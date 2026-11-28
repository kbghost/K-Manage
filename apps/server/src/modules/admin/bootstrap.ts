import argon2 from "argon2";
import type { Env } from "../../config/env.js";
import { User } from "../auth/models.js";

/**
 * Cree ou active automatiquement le compte Super Admin defini dans les variables d'environnement
 * (ADMIN_EMAIL / ADMIN_PASSWORD) afin qu'il puisse se connecter directement depuis /login.
 */
export async function ensurePlatformAdmin(env: Env): Promise<void> {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return;
  const email = env.ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email }).select("_id isPlatformAdmin isActive");
  if (!existing) {
    const passwordHash = await argon2.hash(env.ADMIN_PASSWORD, { type: argon2.argon2id });
    await User.create({
      email,
      passwordHash,
      fullName: env.ADMIN_NAME,
      isPlatformAdmin: true,
      isActive: true,
    });
    console.log(`Compte Super Admin cree : ${email}`);
    return;
  }
  if (!existing.isPlatformAdmin || !existing.isActive) {
    existing.isPlatformAdmin = true;
    existing.isActive = true;
    await existing.save();
  }
}
