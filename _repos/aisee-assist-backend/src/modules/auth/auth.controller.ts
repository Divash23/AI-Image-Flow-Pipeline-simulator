import {
    Controller,
    Post,
    Get,
    Put,
    Patch,
    Delete,
    Body,
    Param,
    ParseIntPipe,
    HttpCode,
    HttpStatus,
    UseInterceptors,
} from '@nestjs/common';
import {
    ApiTags,
    ApiOperation,
    ApiResponse,
    ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { AuthSettingsService } from './auth-settings.service';
import { AuthPolicyService } from './auth-policy.service';
import { LoginDto, LoginResponseDto } from './dto/login.dto';
import { CreateUserDto, UpdateUserDto, UserResponseDto } from './dto/user.dto';
import {
    AuthSettingsDto,
    UpdateAuthSettingsDto,
} from './dto/auth-settings.dto';
import {
    PasswordPolicyDto,
    UpdatePasswordPolicyDto,
} from './dto/password-policy.dto';
import { Roles } from './decorators/roles.decorator';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { AuthInterceptor } from './interceptors/auth.interceptor';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
    constructor(
        private readonly authService: AuthService,
        private readonly authSettingsService: AuthSettingsService,
        private readonly authPolicyService: AuthPolicyService,
    ) {}

    // LOGIN - Public endpoint
    @Post('login')
    @Public()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Login with username and password' })
    @ApiResponse({
        status: 200,
        description: 'Login successful',
        type: LoginResponseDto,
    })
    @ApiResponse({ status: 401, description: 'Invalid credentials' })
    async login(@Body() loginDto: LoginDto): Promise<LoginResponseDto> {
        return this.authService.login(loginDto);
    }

    // LOGOUT - Invalidates the current token on the backend
    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Logout and invalidate current token' })
    @ApiResponse({ status: 204, description: 'Token invalidated' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async logout(@CurrentUser() user: any): Promise<void> {
        await this.authService.invalidateToken(user.id);
    }

    // ME - Requires auth
    @Get('me')
    @UseInterceptors(AuthInterceptor)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Get current user info' })
    @ApiResponse({ status: 200, description: 'Current user info' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    async getCurrentUser(@CurrentUser() user: any) {
        return user;
    }

    // AUTH SETTINGS - Session timeout configuration
    @Get('settings')
    @Public()
    @ApiOperation({ summary: 'Get auth settings including session timeout' })
    @ApiResponse({ status: 200, type: AuthSettingsDto })
    async getSettings(): Promise<AuthSettingsDto> {
        return this.authSettingsService.getSettings();
    }

    @Patch('settings')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Update auth settings (admin only)' })
    @ApiResponse({ status: 200, type: AuthSettingsDto })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 403, description: 'Forbidden - Admin only' })
    async updateSettings(
        @Body() dto: UpdateAuthSettingsDto,
    ): Promise<AuthSettingsDto> {
        return this.authSettingsService.updateSettings(dto);
    }

    // USER MANAGEMENT - Requires auth + admin role
    @Get('users')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({ summary: 'List all users' })
    @ApiResponse({
        status: 200,
        description: 'List of users',
        type: [UserResponseDto],
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 403, description: 'Forbidden - Admin only' })
    async findAllUsers(): Promise<UserResponseDto[]> {
        return this.authService.findAllUsers();
    }

    @Post('users')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Create a new user' })
    @ApiResponse({
        status: 201,
        description: 'User created',
        type: UserResponseDto,
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 403, description: 'Forbidden - Admin only' })
    @ApiResponse({ status: 409, description: 'Username already exists' })
    async createUser(
        @Body() createUserDto: CreateUserDto,
    ): Promise<UserResponseDto> {
        return this.authService.createUser(createUserDto);
    }

    @Put('users/:id')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Update a user' })
    @ApiResponse({
        status: 200,
        description: 'User updated',
        type: UserResponseDto,
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 403, description: 'Forbidden - Admin only' })
    @ApiResponse({ status: 404, description: 'User not found' })
    @ApiResponse({ status: 409, description: 'Username already exists' })
    async updateUser(
        @Param('id', ParseIntPipe) id: number,
        @Body() updateUserDto: UpdateUserDto,
        @CurrentUser()
        currentUser: { id: number; username: string; role: string },
    ): Promise<UserResponseDto> {
        return this.authService.updateUser(id, updateUserDto, currentUser.id);
    }

    @Delete('users/:id')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a user' })
    @ApiResponse({ status: 204, description: 'User deleted' })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({
        status: 403,
        description: 'Forbidden - Admin only or cannot delete system admin',
    })
    @ApiResponse({ status: 404, description: 'User not found' })
    async deleteUser(@Param('id', ParseIntPipe) id: number): Promise<void> {
        return this.authService.deleteUser(id);
    }

    // PASSWORD POLICY - Public GET, admin-only PATCH
    @Get('password-policy')
    @Public()
    @ApiOperation({ summary: 'Get password policy' })
    @ApiResponse({ status: 200, type: PasswordPolicyDto })
    async getPasswordPolicy(): Promise<PasswordPolicyDto> {
        return this.authPolicyService.getPasswordPolicy();
    }

    @Patch('password-policy')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Update password policy (admin only)' })
    @ApiResponse({ status: 200, type: PasswordPolicyDto })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 403, description: 'Forbidden - Admin only' })
    async updatePasswordPolicy(
        @Body() dto: UpdatePasswordPolicyDto,
    ): Promise<PasswordPolicyDto> {
        return this.authPolicyService.updatePasswordPolicy(dto);
    }
}
