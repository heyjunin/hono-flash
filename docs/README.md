# Documentação do Hono Flash

Bem-vindo à documentação completa do **Hono Flash** - um boilerplate completo e production-ready para microserviços usando Hono.

## 📚 Documentação Disponível

### [Architecture](./ARCHITECTURE.md)
Arquitetura do sistema, padrões de design, decisões técnicas e fluxo de requisições.

**Conteúdo:**
- Visão geral da arquitetura
- Camadas da aplicação
- Middleware pipeline
- Error handling
- Caching strategy
- Database schema
- Padrões Hono

### [Development Guide](./DEVELOPMENT.md)
Guia completo de desenvolvimento e extensão do boilerplate.

**Conteúdo:**
- Setup do ambiente
- Adicionar novas rotas
- Criar services
- Criar middlewares
- Validação com Zod
- Trabalhar com database
- Cache com Redis
- Logging
- Testes

### [API Reference](./API.md)
Documentação completa de todos os endpoints da API.

**Conteúdo:**
- Base URL e versionamento
- Rate limiting
- Headers comuns
- Códigos de status
- Todos os endpoints detalhados
- Exemplos de uso
- Idempotency keys
- Conditional requests (ETag)
- Paginação

### [Deployment Guide](./DEPLOY.md)
Guia de deploy em diferentes plataformas.

**Conteúdo:**
- Variáveis de ambiente
- Build para produção
- Deploy em Vercel, Cloudflare, Railway, Fly.io, Render
- Docker
- Configuração de produção
- Monitoramento
- Segurança
- CI/CD

### [Examples](./EXAMPLES.md)
Exemplos práticos de uso da API.

**Conteúdo:**
- Usando RPC Client (type-safe)
- Integração com Next.js
- Formulários HTML
- Server Actions
- Tratamento de erros
- Cache com ETag
- Paginação
- Casos de uso comuns

### [Troubleshooting](./TROUBLESHOOTING.md)
Soluções para problemas comuns.

**Conteúdo:**
- Problemas de setup
- Problemas de database
- Problemas de Redis
- Problemas de API
- Problemas de performance
- Problemas de build
- Problemas de testes
- Debugging

## 🚀 Quick Links

- **[README Principal](../README.md)** - Visão geral e quick start
- **[Cursor Rules](../.cursorrules)** - Regras de desenvolvimento
- **[Test Page](../src/routes/test.ts)** - Página interativa de teste

## 📖 Como Usar Esta Documentação

### Para Começar
1. Leia o [README Principal](../README.md)
2. Explore a [Architecture](./ARCHITECTURE.md) para entender o sistema
3. Siga o [Development Guide](./DEVELOPMENT.md) para desenvolver

### Para Desenvolver
1. [Development Guide](./DEVELOPMENT.md) - Como adicionar features
2. [API Reference](./API.md) - Documentação dos endpoints
3. [Examples](./EXAMPLES.md) - Exemplos práticos

### Para Fazer Deploy
1. [Deployment Guide](./DEPLOY.md) - Guia completo de deploy
2. [Troubleshooting](./TROUBLESHOOTING.md) - Resolver problemas

### Para Resolver Problemas
1. [Troubleshooting](./TROUBLESHOOTING.md) - Problemas comuns
2. [API Reference](./API.md) - Verificar formatos corretos
3. [Development Guide](./DEVELOPMENT.md) - Entender o código

## 🎯 Estrutura da Documentação

```
docs/
├── README.md           # Este arquivo (índice)
├── ARCHITECTURE.md     # Arquitetura e design
├── DEVELOPMENT.md      # Guia de desenvolvimento
├── API.md              # Documentação da API
├── DEPLOY.md           # Guia de deploy
├── EXAMPLES.md         # Exemplos práticos
└── TROUBLESHOOTING.md  # Solução de problemas
```

## 💡 Dicas

- Use `Ctrl+F` (ou `Cmd+F`) para buscar na documentação
- Links internos facilitam navegação entre documentos
- Exemplos de código são testáveis
- Todos os endpoints têm exemplos práticos

## 🔄 Atualizações

Esta documentação é mantida junto com o código. Se encontrar algo desatualizado:

1. Verifique a versão mais recente do código
2. Atualize a documentação correspondente
3. Mantenha exemplos funcionais

---

**Última atualização:** Janeiro 2024

