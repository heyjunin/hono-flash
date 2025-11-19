import { and, eq, lt } from "drizzle-orm";
import { nanoid } from "nanoid";
import { verification } from "../../../auth-schema";
import { db } from "../../db/client";

export type VerificationType = "password-reset" | "email-verification";

/**
 * Cria um token de verificação e salva no banco
 *
 * @param identifier - Email ou identificador do usuário
 * @param type - Tipo de verificação (password-reset ou email-verification)
 * @param expiresInHours - Horas até expiração (padrão: 1h para reset, 24h para verificação)
 * @returns Token gerado
 */
export async function createVerificationToken(
	identifier: string,
	type: VerificationType,
	expiresInHours: number = type === "password-reset" ? 1 : 24,
): Promise<string> {
	const token = nanoid(32); // Token seguro de 32 caracteres
	const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);
	const now = new Date();

	// Remove tokens antigos do mesmo tipo e identificador
	await db.delete(verification).where(
		and(
			eq(verification.identifier, identifier),
			eq(verification.value, type), // Usamos value para armazenar o tipo
		),
	);

	// Cria novo token
	await db.insert(verification).values({
		id: nanoid(),
		identifier,
		value: `${type}:${token}`, // Armazena tipo e token juntos
		expiresAt,
		createdAt: now,
		updatedAt: now,
	});

	return token;
}

/**
 * Verifica e valida um token de verificação
 *
 * @param identifier - Email ou identificador do usuário
 * @param token - Token a verificar
 * @param type - Tipo de verificação esperado
 * @returns true se válido, false caso contrário
 */
export async function verifyToken(
	identifier: string,
	token: string,
	type: VerificationType,
): Promise<boolean> {
	const now = new Date();

	// Busca token no banco
	const tokens = await db
		.select()
		.from(verification)
		.where(
			and(
				eq(verification.identifier, identifier),
				eq(verification.value, `${type}:${token}`),
			),
		)
		.limit(1);

	if (tokens.length === 0) {
		return false;
	}

	const verificationRecord = tokens[0];

	// Verifica se não expirou
	if (new Date(verificationRecord.expiresAt) < now) {
		// Remove token expirado
		await db
			.delete(verification)
			.where(eq(verification.id, verificationRecord.id));
		return false;
	}

	return true;
}

/**
 * Remove um token de verificação após uso
 *
 * @param identifier - Email ou identificador do usuário
 * @param token - Token a remover
 * @param type - Tipo de verificação
 */
export async function deleteVerificationToken(
	identifier: string,
	token: string,
	type: VerificationType,
): Promise<void> {
	await db
		.delete(verification)
		.where(
			and(
				eq(verification.identifier, identifier),
				eq(verification.value, `${type}:${token}`),
			),
		);
}

/**
 * Limpa tokens expirados (útil para manutenção)
 */
export async function cleanupExpiredTokens(): Promise<number> {
	const now = new Date();
	const result = await db
		.delete(verification)
		.where(lt(verification.expiresAt, now));

	return result.rowCount || 0;
}
