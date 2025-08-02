# Controle de Versão - Git

## Configuração Inicial

### 1. Inicializar Repositório (se ainda não foi feito)
```bash
git init
git add .
git commit -m "Inicial: Sistema PDV completo"
```

### 2. Adicionar Repositório Remoto
```bash
# GitHub
git remote add origin https://github.com/seu-usuario/sistema-pdv-mercado.git

# GitLab
git remote add origin https://gitlab.com/seu-usuario/sistema-pdv-mercado.git

# Bitbucket
git remote add origin https://bitbucket.org/seu-usuario/sistema-pdv-mercado.git
```

### 3. Enviar para Repositório Remoto
```bash
git branch -M main
git push -u origin main
```

## Arquivos Ignorados

O `.gitignore` inclui:
- **node_modules/** - Dependências do Node.js
- **database/*.db** - Arquivos de banco de dados SQLite
- **.env** - Variáveis de ambiente (dados sensíveis)
- **logs/** - Arquivos de log
- **backups/** - Backups do sistema
- **TEF/** - Arquivos temporários do TEF
- **uploads/** - Uploads de usuários
- **cache/** - Arquivos de cache

## Fluxo de Trabalho Recomendado

### 1. Criar Nova Funcionalidade
```bash
# Criar branch para nova funcionalidade
git checkout -b feature/nova-funcionalidade

# Fazer alterações...
git add .
git commit -m "feat: Adicionar nova funcionalidade"

# Enviar branch
git push origin feature/nova-funcionalidade
```

### 2. Correção de Bugs
```bash
# Criar branch para correção
git checkout -b fix/corrigir-bug

# Fazer correções...
git add .
git commit -m "fix: Corrigir bug no módulo X"

# Enviar branch
git push origin fix/corrigir-bug
```

### 3. Merge para Main
```bash
# Voltar para main
git checkout main

# Atualizar main
git pull origin main

# Fazer merge
git merge feature/nova-funcionalidade

# Enviar para remoto
git push origin main

# Deletar branch local
git branch -d feature/nova-funcionalidade

# Deletar branch remota
git push origin --delete feature/nova-funcionalidade
```

## Padrão de Commits

### Tipos de Commit
- **feat**: Nova funcionalidade
- **fix**: Correção de bug
- **docs**: Alterações na documentação
- **style**: Formatação, ponto e vírgula, etc
- **refactor**: Refatoração de código
- **test**: Adição de testes
- **chore**: Tarefas de manutenção

### Exemplos
```bash
git commit -m "feat: Adicionar integração TEF"
git commit -m "fix: Corrigir cálculo de desconto no PDV"
git commit -m "docs: Atualizar README com instruções de instalação"
git commit -m "style: Corrigir indentação no arquivo produtos.js"
git commit -m "refactor: Reorganizar estrutura do módulo vendas"
git commit -m "test: Adicionar testes para API de produtos"
git commit -m "chore: Atualizar dependências do package.json"
```

## Branches

### Estrutura Recomendada
- **main** - Código de produção
- **develop** - Código de desenvolvimento
- **feature/*** - Novas funcionalidades
- **fix/*** - Correções
- **hotfix/*** - Correções urgentes em produção
- **release/*** - Preparação para release

### Exemplo de Fluxo GitFlow
```bash
# Criar branch develop
git checkout -b develop

# Nova funcionalidade
git checkout -b feature/relatorios-avancados develop

# Finalizar funcionalidade
git checkout develop
git merge feature/relatorios-avancados
git branch -d feature/relatorios-avancados

# Preparar release
git checkout -b release/v1.1.0 develop

# Finalizar release
git checkout main
git merge release/v1.1.0
git tag v1.1.0
git checkout develop
git merge release/v1.1.0
git branch -d release/v1.1.0
```

## Tags de Versão

### Criar Tags
```bash
# Tag simples
git tag v1.0.0

# Tag com anotação
git tag -a v1.0.0 -m "Versão 1.0.0 - Sistema PDV completo"

# Enviar tags
git push origin --tags
```

### Versionamento Semântico
- **v1.0.0** - Versão inicial
- **v1.1.0** - Nova funcionalidade (minor)
- **v1.0.1** - Correção de bug (patch)
- **v2.0.0** - Breaking changes (major)

## Configurações Úteis

### Configurar Git
```bash
# Configurar usuário
git config --global user.name "Seu Nome"
git config --global user.email "seu.email@exemplo.com"

# Configurar editor padrão
git config --global core.editor "code --wait"

# Configurar push padrão
git config --global push.default simple

# Configurar linha de comando colorida
git config --global color.ui auto
```

### Aliases Úteis
```bash
git config --global alias.st status
git config --global alias.co checkout
git config --global alias.br branch
git config --global alias.cm commit
git config --global alias.lg "log --oneline --decorate --graph"
```

## Scripts Úteis

### 1. Script de Deploy
```bash
#!/bin/bash
# scripts/deploy.sh

echo "Fazendo deploy do sistema..."

# Atualizar código
git pull origin main

# Instalar dependências
npm install --production

# Executar migrações (se houver)
npm run migrate

# Reiniciar serviço
pm2 restart pdv-sistema

echo "Deploy concluído!"
```

### 2. Script de Backup
```bash
#!/bin/bash
# scripts/backup.sh

echo "Fazendo backup do sistema..."

# Criar backup do banco
cp database/pdv.db "backups/pdv-$(date +%Y%m%d_%H%M%S).db"

# Fazer commit das alterações
git add .
git commit -m "backup: $(date)"

echo "Backup concluído!"
```

## Boas Práticas

### 1. Commits
- Fazer commits pequenos e frequentes
- Usar mensagens descritivas
- Não commitar arquivos temporários
- Revisar alterações antes do commit

### 2. Branches
- Usar nomes descritivos para branches
- Manter branches atualizadas
- Deletar branches após merge
- Não trabalhar diretamente na main

### 3. Segurança
- Nunca commitar senhas ou dados sensíveis
- Usar .env para variáveis de ambiente
- Manter .gitignore atualizado
- Revisar histórico regularmente

### 4. Colaboração
- Fazer pull requests para mudanças importantes
- Revisar código de outros desenvolvedores
- Documentar mudanças significativas
- Manter comunicação clara

## Recuperação de Emergência

### Desfazer Último Commit
```bash
# Manter alterações
git reset --soft HEAD~1

# Descartar alterações
git reset --hard HEAD~1
```

### Reverter Commit Específico
```bash
git revert <hash-do-commit>
```

### Recuperar Arquivo Deletado
```bash
git checkout HEAD -- arquivo-deletado.js
```

### Limpar Mudanças Não Commitadas
```bash
# Limpar arquivos modificados
git checkout .

# Limpar arquivos não rastreados
git clean -fd
```
