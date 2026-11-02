import { Controller, Delete, Get, Headers, HttpCode, HttpException, Param } from '@nestjs/common'

/** Settings fixture only: real BFF cookie/CSRF runs, OAuth authorization does not. */
@Controller('api/v1/me/mcp-connections')
export class McpConnectionsMockController {
  private revoked = new Set<string>()
  private requireWebSession(authorization: string) {
    if (authorization !== 'Bearer e2e-access-token') throw new HttpException('Unauthorized', 401)
  }

  @Get()
  list(@Headers('authorization') authorization: string) {
    this.requireWebSession(authorization)
    return { connections: ['a', 'b'].filter((id) => !this.revoked.has(id)).map((id) => ({
      id: `e2e-app-${id}`, clientName: id === 'a' ? 'ChatGPT (dynamic registration)' : 'Claude (dynamic registration)',
      scopes: id === 'a' ? ['reference:read', 'reference:create'] : ['reference:read'], connectedAt: '2026-10-24T00:00:00Z',
    })) }
  }

  @Delete(':id')
  @HttpCode(204)
  revoke(@Headers('authorization') authorization: string, @Param('id') id: string) {
    this.requireWebSession(authorization)
    if (id !== 'e2e-app-a' && id !== 'e2e-app-b') throw new HttpException('Not found', 404)
    this.revoked.add(id.slice(-1))
  }
}
