import { Injectable, OnModuleInit } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import {
    PasswordPolicyDto,
    UpdatePasswordPolicyDto,
} from './dto/password-policy.dto';

const PASSWORD_POLICY_KEY = 'auth:password-policy';

@Injectable()
export class AuthPolicyService implements OnModuleInit {
    constructor(private readonly redisService: RedisService) {}

    async onModuleInit(): Promise<void> {
        // Initialize defaults if not exist
        const passwordExists =
            await this.redisService.exists(PASSWORD_POLICY_KEY);
        if (!passwordExists) {
            await this.setPasswordPolicy(this.getDefaultPasswordPolicy());
        }
    }

    private getDefaultPasswordPolicy(): PasswordPolicyDto {
        return {
            minLength: 8,
            requireUppercase: false,
            requireLowercase: false,
            requireDigit: false,
            requireSpecialChar: false,
        };
    }

    async getPasswordPolicy(): Promise<PasswordPolicyDto> {
        const exists = await this.redisService.exists(PASSWORD_POLICY_KEY);
        if (!exists) {
            return this.getDefaultPasswordPolicy();
        }
        const data = await this.redisService.getHash(PASSWORD_POLICY_KEY);
        return this.parsePasswordPolicy(data);
    }

    async updatePasswordPolicy(
        dto: UpdatePasswordPolicyDto,
    ): Promise<PasswordPolicyDto> {
        const current = await this.getPasswordPolicy();
        const updated = { ...current, ...dto };
        await this.setPasswordPolicy(updated);
        return updated;
    }

    private async setPasswordPolicy(policy: PasswordPolicyDto): Promise<void> {
        await this.redisService.setHash(PASSWORD_POLICY_KEY, {
            minLength: policy.minLength.toString(),
            requireUppercase: policy.requireUppercase.toString(),
            requireLowercase: policy.requireLowercase.toString(),
            requireDigit: policy.requireDigit.toString(),
            requireSpecialChar: policy.requireSpecialChar.toString(),
        });
    }

    private parsePasswordPolicy(
        data: Record<string, string>,
    ): PasswordPolicyDto {
        return {
            minLength: parseInt(data.minLength || '8', 10),
            requireUppercase: data.requireUppercase === 'true',
            requireLowercase: data.requireLowercase === 'true',
            requireDigit: data.requireDigit === 'true',
            requireSpecialChar: data.requireSpecialChar === 'true',
        };
    }

    validatePassword(password: string, policy: PasswordPolicyDto): string[] {
        const errors: string[] = [];

        if (password.length < policy.minLength) {
            errors.push(
                `Password must be at least ${policy.minLength} characters`,
            );
        }
        if (policy.requireUppercase && !/[A-Z]/.test(password)) {
            errors.push('Password must contain at least one uppercase letter');
        }
        if (policy.requireLowercase && !/[a-z]/.test(password)) {
            errors.push('Password must contain at least one lowercase letter');
        }
        if (policy.requireDigit && !/\d/.test(password)) {
            errors.push('Password must contain at least one digit');
        }
        if (
            policy.requireSpecialChar &&
            !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
        ) {
            errors.push('Password must contain at least one special character');
        }

        return errors;
    }
}
