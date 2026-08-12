import { z } from 'zod'

export const TokenResponseSchema = z.object({
  accessToken: z.string(),
  accessExpiresIn: z.number(),
  refreshToken: z.string().optional(),
  refreshExpiresIn: z.number().optional(),
  tokenType: z.string(),
})

export const LoginTokenResponseSchema = z.object({
  accessToken: z.string(),
  accessExpiresIn: z.number(),
  tokenType: z.literal('Bearer'),
}).strict()

export type LoginTokenResponse = z.infer<typeof LoginTokenResponseSchema>

export type ApiTokenResponse = z.infer<typeof TokenResponseSchema>
