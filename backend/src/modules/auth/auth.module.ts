import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SessionGuard } from './session.guard';
import { DatabaseModule } from '../database/database.module';

@Module({
  // No module-wide secret: AuthService passes JWT_SECRET on every sign/verify, so a
  // missing secret disables the login instead of falling back to a default key.
  imports: [JwtModule.register({}), DatabaseModule],
  controllers: [AuthController],
  providers: [AuthService, SessionGuard],
  exports: [AuthService, SessionGuard],
})
export class AuthModule {}
