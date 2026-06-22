import {
    Injectable,
    Logger,
    UnauthorizedException,
    ConflictException,
    NotFoundException,
    ForbiddenException,
    BadRequestException,
    Inject,
    forwardRef,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { UserEntity } from './entities/user.entity';
import { CreateUserDto, UpdateUserDto, UserResponseDto } from './dto/user.dto';
import { LoginDto, LoginResponseDto } from './dto/login.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { AuthPolicyService } from './auth-policy.service';
import { WebsocketService } from '../websocket/websocket.service';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        @InjectRepository(UserEntity)
        private readonly userRepository: Repository<UserEntity>,
        private readonly jwtService: JwtService,
        private readonly authPolicyService: AuthPolicyService,
        @Inject(forwardRef(() => WebsocketService))
        private readonly websocketService: WebsocketService,
    ) {}

    async login(loginDto: LoginDto): Promise<LoginResponseDto> {
        const user = await this.userRepository.findOne({
            where: { username: loginDto.username },
        });

        if (!user) {
            throw new UnauthorizedException('Invalid credentials');
        }

        const isPasswordValid = await bcrypt.compare(
            loginDto.password,
            user.passwordHash,
        );
        if (!isPasswordValid) {
            throw new UnauthorizedException('Invalid credentials');
        }

        const payload: JwtPayload = {
            sub: user.id,
            username: user.username,
            role: user.role,
        };

        return {
            accessToken: this.jwtService.sign(payload),
            user: {
                id: user.id,
                username: user.username,
                role: user.role,
            },
        };
    }

    async findUserById(id: number): Promise<UserEntity | null> {
        return this.userRepository.findOne({ where: { id } });
    }

    async invalidateToken(userId: number): Promise<void> {
        await this.userRepository.update(userId, {
            tokenInvalidatedAt: new Date(),
        });
        this.logger.log(`Token invalidated for user ${userId}`);
    }

    async findAllUsers(): Promise<UserResponseDto[]> {
        const users = await this.userRepository.find({
            order: { createdAt: 'DESC' },
        });
        return users.map(this.toUserResponse);
    }

    async createUser(createUserDto: CreateUserDto): Promise<UserResponseDto> {
        // Validate password against policy
        const passwordPolicy = await this.authPolicyService.getPasswordPolicy();
        const passwordErrors = this.authPolicyService.validatePassword(
            createUserDto.password,
            passwordPolicy,
        );
        if (passwordErrors.length > 0) {
            throw new BadRequestException({
                message: 'Password does not meet requirements',
                errors: passwordErrors,
            });
        }

        const existingUser = await this.userRepository.findOne({
            where: { username: createUserDto.username },
        });

        if (existingUser) {
            throw new ConflictException('Username already exists');
        }

        const passwordHash = await bcrypt.hash(createUserDto.password, 10);
        const user = this.userRepository.create({
            username: createUserDto.username,
            passwordHash,
            role: createUserDto.role,
            isSystemUser: false,
        });

        const savedUser = await this.userRepository.save(user);
        return this.toUserResponse(savedUser);
    }

    async updateUser(
        id: number,
        updateUserDto: UpdateUserDto,
        currentUserId?: number,
    ): Promise<UserResponseDto> {
        const user = await this.userRepository.findOne({ where: { id } });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        // Prevent demoting system admin
        if (
            user.isSystemUser &&
            updateUserDto.role &&
            updateUserDto.role !== 'admin'
        ) {
            throw new ForbiddenException('Cannot change role of system admin');
        }

        // Prevent admin from demoting themselves
        if (
            currentUserId === id &&
            updateUserDto.role &&
            updateUserDto.role !== 'admin'
        ) {
            throw new ForbiddenException(
                'Cannot demote your own admin account',
            );
        }

        if (updateUserDto.username) {
            const existingUser = await this.userRepository.findOne({
                where: { username: updateUserDto.username },
            });
            if (existingUser && existingUser.id !== id) {
                throw new ConflictException('Username already exists');
            }
            user.username = updateUserDto.username;
        }

        if (updateUserDto.password) {
            // Validate new password against policy
            const passwordPolicy =
                await this.authPolicyService.getPasswordPolicy();
            const passwordErrors = this.authPolicyService.validatePassword(
                updateUserDto.password,
                passwordPolicy,
            );
            if (passwordErrors.length > 0) {
                throw new BadRequestException({
                    message: 'Password does not meet requirements',
                    errors: passwordErrors,
                });
            }

            user.passwordHash = await bcrypt.hash(updateUserDto.password, 10);

            // Invalidate all tokens issued before now
            user.tokenInvalidatedAt = new Date();

            // Force logout all active sessions for this user
            this.websocketService.emitUserForceLogout(id, 'password-changed');
        }

        if (updateUserDto.role) {
            const previousRole = user.role;
            user.role = updateUserDto.role;

            // Notify user of role change if role actually changed
            if (previousRole !== updateUserDto.role) {
                this.websocketService.emitUserRoleChanged(
                    id,
                    updateUserDto.role,
                );
            }
        }

        const savedUser = await this.userRepository.save(user);
        return this.toUserResponse(savedUser);
    }

    async deleteUser(id: number): Promise<void> {
        const user = await this.userRepository.findOne({ where: { id } });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        if (user.isSystemUser) {
            throw new ForbiddenException('Cannot delete system admin');
        }

        // Emit force logout BEFORE deleting user (so they're still in their room)
        this.websocketService.emitUserForceLogout(id, 'user-deleted');

        await this.userRepository.remove(user);
    }

    private toUserResponse(user: UserEntity): UserResponseDto {
        return {
            id: user.id,
            username: user.username,
            role: user.role,
            isSystemUser: user.isSystemUser,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
        };
    }
}
