import { eq } from 'drizzle-orm';
import { user } from '../../../auth-schema';
import { authService } from '../../services/auth.service';
import { logger } from '../../utils/logger';
import { db } from '../client';
import { BaseSeeder } from './BaseSeeder';

interface UserData {
  email: string;
  password: string;
  name: string;
  role?: 'admin' | 'moderator' | 'manager' | 'user';
}

export class UsersSeeder extends BaseSeeder {
  name = 'UsersSeeder';

  async run(): Promise<void> {
    // Lista de usuários com diferentes roles
    const users: UserData[] = [
      {
        email: 'admin@example.com',
        password: 'admin123',
        name: 'Admin User',
        role: 'admin',
      },
      {
        email: 'moderator@example.com',
        password: 'mod123',
        name: 'Moderator User',
        role: 'moderator',
      },
      {
        email: 'manager@example.com',
        password: 'mgr123',
        name: 'Manager User',
        role: 'manager',
      },
      {
        email: 'user1@example.com',
        password: 'user123',
        name: 'Test User 1',
        role: 'user',
      },
      {
        email: 'user2@example.com',
        password: 'user123',
        name: 'Test User 2',
        role: 'user',
      },
    ];

    // Criar todos os usuários
    for (const userData of users) {
      await this.createUser(userData);
    }
  }

  /**
   * Verifica se o usuário já existe no banco de dados
   */
  private async userExists(email: string): Promise<boolean> {
    try {
      const existingUser = await db
        .select()
        .from(user)
        .where(eq(user.email, email))
        .limit(1);
      return existingUser.length > 0;
    } catch (error) {
      logger.warn({ error, email }, 'Error checking if user exists');
      return false;
    }
  }

  /**
   * Cria um usuário usando o AuthService
   * Usa authService.createUser() para criação programática
   */
  private async createUser(userData: UserData): Promise<void> {
    try {
      // Verifica se o usuário já existe
      const exists = await this.userExists(userData.email);
      if (exists) {
        logger.info({ email: userData.email }, 'User already exists, skipping');
        return;
      }

      // Usa o AuthService para criar o usuário
      const createdUser = await authService.createUser(
        userData.email,
        userData.password,
        userData.name,
        userData.role || 'user'
      );

      if (!createdUser) {
        logger.error(
          { email: userData.email },
          'Failed to create user - no user returned'
        );
        return;
      }

      logger.info(
        {
          email: userData.email,
          userId: createdUser.id,
          role: userData.role || 'user',
        },
        'User created successfully'
      );
    } catch (error: unknown) {
      const err = error as { message?: string; name?: string; code?: string };
      logger.error(
        {
          error: err?.message || String(error),
          errorName: err?.name,
          errorCode: err?.code,
          email: userData.email,
        },
        'Error creating user'
      );
      // Não lança erro para não interromper o processo de seeding
    }
  }
}
