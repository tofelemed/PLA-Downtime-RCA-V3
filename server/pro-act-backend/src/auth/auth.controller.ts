import {
  Controller,
  Post,
  Body,
  Request,
  Get,
  UnauthorizedException,
  HttpCode,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  ApiBody,
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';
import {
  LoginResponseDto,
  ProfileResponseDto,
} from './dto/session-response.dto';
import { CurrentUser } from './decorators/current-user.decorator';
import { AuthenticatedUser } from './interfaces/jwt-payload.interface';
import { Roles } from './decorators/roles.decorator';
import { Public, PublicIf } from '../common/decorators/public.decorator';
import { SharedRateLimit } from '../common/throttling/shared-rate-limit';

// Sign-in, refresh, registration, logout and token checks count in the rate-limit bucket shared by every API
// process (@SharedRateLimit, multi-process API security review 8 Dec 2026).
@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @SharedRateLimit()
  @HttpCode(200)
  @ApiOperation({ summary: 'User login' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 200,
    description:
      'Login successful; `user.scopes` and `user.homeTenantId` carry the grants the browser derives its roles from',
    type: LoginResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Body() body: LoginDto) {
    const user = await this.authService.validateUser(body.email, body.password);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Account is inactive');
    }
    return this.authService.login(user);
  }

  // Admin-only; public only while AUTH_ALLOW_PUBLIC_REGISTRATION=true (local dev / e2e).
  // The first SuperAdmin of an empty database comes from `npm run db:bootstrap-admin`.
  @PublicIf('AUTH_ALLOW_PUBLIC_REGISTRATION')
  @Roles('SuperAdmin', 'OrgAdmin', 'TenantAdmin', 'manager_approver')
  @Post('register')
  @SharedRateLimit()
  @ApiOperation({
    summary:
      'Register new user (admin roles; a caller cannot grant a role above its own). Can auto-create organization and tenant if names are provided.',
  })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({ status: 201, description: 'User registered successfully' })
  @ApiResponse({
    status: 400,
    description:
      'Invalid data; PLANT_WEEK_SETTINGS_REQUIRED when the call creates a plant without weekStart and weekendDays',
  })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  async register(@Body() body: RegisterDto) {
    return this.authService.register({
      name: body.name,
      email: body.email,
      password: body.password,
      role: body.role,
      tenantId:
        body.tenantId && body.tenantId.trim() !== ''
          ? body.tenantId
          : undefined,
      organizationId:
        body.organizationId && body.organizationId.trim() !== ''
          ? body.organizationId
          : undefined,
      organizationName: body.organizationName,
      tenantName: body.tenantName,
      weekStart: body.weekStart,
      weekendDays: body.weekendDays,
      isActive: true,
    });
  }

  @Public()
  @Post('refresh')
  @SharedRateLimit()
  @HttpCode(200)
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiBody({ type: RefreshTokenDto })
  @ApiResponse({
    status: 200,
    description: 'Token refreshed successfully',
    type: LoginResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
  async refresh(@Body() body: RefreshTokenDto) {
    return this.authService.refreshToken(body.refreshToken);
  }

  @Get('profile')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({
    status: 200,
    description:
      'Return user profile with the user_scopes grants (`scopes`) and `homeTenantId`',
    type: ProfileResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async profile(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.profile(user);
  }

  @Public()
  @Post('logout')
  @SharedRateLimit()
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Logout: revokes the refresh token family sent in the body; the client discards its tokens',
  })
  @ApiBody({ type: LogoutDto, required: false })
  @ApiResponse({ status: 200, description: 'Logout successful' })
  async logout(@Body() body: LogoutDto) {
    await this.authService.logout(body?.refreshToken);
    return { message: 'Logout successful. Please discard your token.' };
  }

  @Public()
  @Post('validate-token')
  @SharedRateLimit()
  @HttpCode(200)
  @ApiOperation({ summary: 'Validate token' })
  @ApiResponse({ status: 200, description: 'Token is valid' })
  @ApiResponse({ status: 401, description: 'Token is invalid' })
  async validateToken(@Body() body: { token: string }) {
    const payload = await this.authService.validateToken(body.token);
    return { valid: true, payload };
  }
}
