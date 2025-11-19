import { BaseSeeder } from './BaseSeeder';
import { db } from '../client';
import { logger } from '../../utils/logger';
import { neon } from '@neondatabase/serverless';
import { getRequiredEnvVar } from '../../utils/getEnv';
import { organization, member } from '../../../auth-schema';
import { eq, and } from 'drizzle-orm';
import { nanoid } from 'nanoid';

// Cliente SQL direto para queries customizadas
const sql = neon(getRequiredEnvVar('DATABASE_URL'));

interface OrganizationData {
  name: string;
  slug: string;
  logo?: string;
  metadata?: Record<string, any>;
}

interface MemberAssignment {
  userEmail: string;
  role: 'admin' | 'member' | 'owner' | ('admin' | 'member' | 'owner')[];
}

export class OrganizationsSeeder extends BaseSeeder {
  name = 'OrganizationsSeeder';

  async run(): Promise<void> {
    // Lista de organizações a criar
    const organizations: (OrganizationData & {
      members: MemberAssignment[];
    })[] = [
      {
        name: 'Acme Corporation',
        slug: 'acme-corp',
        logo: 'https://example.com/logos/acme.png',
        metadata: {
          industry: 'Technology',
          founded: '2020',
        },
        members: [
          { userEmail: 'admin@example.com', role: 'owner' },
          { userEmail: 'user1@example.com', role: 'admin' },
          { userEmail: 'user2@example.com', role: 'member' },
        ],
      },
      {
        name: 'Tech Startup Inc',
        slug: 'tech-startup',
        metadata: {
          industry: 'Software',
          stage: 'Series A',
        },
        members: [
          { userEmail: 'admin@example.com', role: 'owner' },
          { userEmail: 'user1@example.com', role: 'member' },
        ],
      },
      {
        name: 'Design Studio',
        slug: 'design-studio',
        logo: 'https://example.com/logos/design.png',
        members: [
          { userEmail: 'admin@example.com', role: 'owner' },
          { userEmail: 'user2@example.com', role: 'admin' },
        ],
      },
    ];

    // Criar organizações e adicionar membros
    for (const orgData of organizations) {
      const { members, ...orgInfo } = orgData;
      await this.createOrganization(orgInfo, members);
    }
  }

  /**
   * Verifica se a organização já existe pelo slug
   */
  private async organizationExists(slug: string): Promise<boolean> {
    try {
      const existingOrgs = await db
        .select()
        .from(organization)
        .where(eq(organization.slug, slug))
        .limit(1);
      return existingOrgs.length > 0;
    } catch (error) {
      logger.warn({ error, slug }, 'Error checking if organization exists');
      // Em caso de erro, assume que não existe para tentar criar
      return false;
    }
  }

  /**
   * Obtém o ID do usuário pelo email
   */
  private async getUserIdByEmail(email: string): Promise<string | null> {
    try {
      // Busca o usuário no banco de dados usando o cliente SQL direto
      const users = await sql`SELECT id FROM "user" WHERE email = ${email} LIMIT 1`;

      if (Array.isArray(users) && users.length > 0) {
        return (users[0] as any).id;
      }

      return null;
    } catch (error) {
      logger.warn({ error, email }, 'Error getting user ID by email');
      return null;
    }
  }

  /**
   * Cria uma organização e adiciona membros usando Drizzle diretamente
   */
  private async createOrganization(
    orgData: OrganizationData,
    members: MemberAssignment[]
  ): Promise<void> {
    try {
      // Verifica se a organização já existe
      const exists = await this.organizationExists(orgData.slug);
      if (exists) {
        logger.info(
          { slug: orgData.slug },
          'Organization already exists, skipping'
        );
        return;
      }

      // Obtém o ID do usuário admin para criar a organização
      const adminUserId = await this.getUserIdByEmail('admin@example.com');

      if (!adminUserId) {
        logger.warn(
          { slug: orgData.slug },
          'Admin user not found, cannot create organization'
        );
        return;
      }

      const orgId = nanoid();
      const now = new Date();

      // Cria a organização usando Drizzle
      await db.insert(organization).values({
        id: orgId,
        name: orgData.name,
        slug: orgData.slug,
        logo: orgData.logo || null,
        metadata: orgData.metadata ? JSON.stringify(orgData.metadata) : null,
        createdAt: now,
      });

      logger.info(
        {
          organizationId: orgId,
          name: orgData.name,
          slug: orgData.slug,
        },
        'Organization created successfully'
      );

      // Adiciona membros à organização
      for (const memberData of members) {
        await this.addMemberToOrganization(
          orgId,
          memberData.userEmail,
          memberData.role
        );
      }
    } catch (error) {
      logger.error(
        { error, slug: orgData.slug },
        'Error creating organization'
      );
      // Não lança erro para não interromper o processo de seeding
    }
  }

  /**
   * Adiciona um membro à organização usando Drizzle diretamente
   */
  private async addMemberToOrganization(
    organizationId: string,
    userEmail: string,
    role: 'admin' | 'member' | 'owner' | ('admin' | 'member' | 'owner')[]
  ): Promise<void> {
    try {
      const userId = await this.getUserIdByEmail(userEmail);

      if (!userId) {
        logger.warn(
          { userEmail, organizationId },
          'User not found, cannot add to organization'
        );
        return;
      }

      // Verifica se o membro já existe
      const existingMembers = await db
        .select()
        .from(member)
        .where(
          and(
            eq(member.organizationId, organizationId),
            eq(member.userId, userId)
          )
        )
        .limit(1);

      if (existingMembers.length > 0) {
        logger.info(
          { userEmail, organizationId },
          'Member already exists in organization, skipping'
        );
        return;
      }

      // Normaliza o role (pode ser array ou string)
      const memberRole = Array.isArray(role) ? role[0] : role;

      // Adiciona o membro usando Drizzle
      await db.insert(member).values({
        id: nanoid(),
        organizationId,
        userId,
        role: memberRole,
        createdAt: new Date(),
      });

      logger.info(
        {
          userEmail,
          organizationId,
          role: memberRole,
        },
        'Member added to organization successfully'
      );
    } catch (error) {
      logger.error(
        { error, userEmail, organizationId },
        'Error adding member to organization'
      );
      // Não lança erro para não interromper o processo de seeding
    }
  }
}
