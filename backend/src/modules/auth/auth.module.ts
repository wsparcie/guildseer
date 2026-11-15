import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { SessionGuard } from './session.guard';

@Module({
  // No module-wide secret: AuthService passes JWT_SECRET on every sign/verify, so a
  // missing secret disables the login instead of falling back to a default key.
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, SessionGuard, JwtAuthGuard],
  exports: [AuthService, SessionGuard, JwtAuthGuard],
})
export class AuthModule {}
