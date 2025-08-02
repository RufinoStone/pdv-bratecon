# Sistema PDV para Mercados

Um sistema completo de Ponto de Venda (PDV) desenvolvido para mercados e pequenos comércios, com interface web moderna e funcionalidades completas de gestão.

## 🚀 Funcionalidades

### 📊 PDV (Ponto de Venda)
- Interface intuitiva para vendas
- Busca de produtos por código de barras ou nome
- Carrinho de compras interativo
- Múltiplas formas de pagamento
- Geração de comprovantes
- Controle de desconto

### 📦 Gestão de Produtos
- Cadastro completo de produtos
- Controle de estoque
- Categorização
- Gestão de preços (custo e venda)
- Código de barras
- Alertas de estoque baixo

### 📈 Controle de Estoque
- Movimentações de entrada e saída
- Histórico detalhado
- Produtos com estoque baixo
- Ajustes de estoque
- Relatórios de estoque

### 🧾 Gestão de Vendas
- Histórico completo de vendas
- Detalhes por venda
- Filtros por período
- Informações do cliente
- Status das vendas

### 📊 Relatórios
- Resumo financeiro
- Produtos mais vendidos
- Vendas por forma de pagamento
- Relatórios por vendedor
- Análise de categorias

### 👥 Gestão de Usuários
- Controle de acesso
- Perfis (Administrador/Operador)
- Auditoria de ações
- Alteração de senhas

## 🛠️ Tecnologias Utilizadas

### Backend
- **Node.js** - Runtime JavaScript
- **Express.js** - Framework web
- **SQLite** - Banco de dados
- **bcrypt** - Criptografia de senhas
- **JWT** - Autenticação (preparado)

### Frontend
- **HTML5** - Estrutura
- **CSS3** - Estilização moderna
- **JavaScript ES6+** - Interatividade
- **Font Awesome** - Ícones

## 📋 Pré-requisitos

- Node.js (versão 14 ou superior)
- npm (gerenciador de pacotes do Node.js)

## 🔧 Instalação

1. **Clone ou baixe o projeto**
   ```bash
   git clone <url-do-repositorio>
   cd sistema-pdv-mercado
   ```

2. **Instale as dependências**
   ```bash
   npm install
   ```

3. **Configure o banco de dados**
   ```bash
   npm run init-db
   ```

4. **Inicie o servidor**
   ```bash
   npm start
   ```

   Para desenvolvimento (com auto-reload):
   ```bash
   npm run dev
   ```

5. **Acesse o sistema**
   - Abra o navegador e vá para: `http://localhost:3000`

## 🔐 Acesso Inicial

**Usuário Administrador Padrão:**
- **Email:** admin@mercado.com
- **Senha:** admin123

> ⚠️ **IMPORTANTE:** Altere a senha padrão após o primeiro acesso!

## 📁 Estrutura do Projeto

```
sistema-pdv-mercado/
├── public/                 # Frontend (HTML, CSS, JS)
│   ├── css/
│   ├── js/
│   └── index.html
├── routes/                 # Rotas da API
│   ├── produtos.js
│   ├── vendas.js
│   ├── estoque.js
│   ├── usuarios.js
│   └── relatorios.js
├── scripts/               # Scripts utilitários
│   └── init-database.js
├── database/              # Banco de dados SQLite
├── server.js              # Servidor principal
└── package.json
```

## 🔄 Scripts Disponíveis

- `npm start` - Inicia o servidor em produção
- `npm run dev` - Inicia o servidor com nodemon (desenvolvimento)
- `npm run init-db` - Inicializa o banco de dados

## 📱 Interface Responsiva

O sistema foi desenvolvido com design responsivo, funcionando perfeitamente em:
- 💻 Computadores desktop
- 📱 Tablets
- 📲 Smartphones

## 🔒 Níveis de Acesso

### Administrador
- Acesso completo a todas as funcionalidades
- Gestão de usuários
- Relatórios avançados
- Configurações do sistema

### Operador
- PDV (vendas)
- Consulta de produtos
- Consulta de vendas
- Controle básico de estoque

## 🗄️ Banco de Dados

O sistema utiliza SQLite com as seguintes tabelas principais:

- **usuarios** - Controle de acesso
- **categorias** - Categorias de produtos
- **produtos** - Cadastro de produtos
- **vendas** - Registro de vendas
- **itens_venda** - Itens de cada venda
- **movimentacoes_estoque** - Histórico de estoque

## 🚀 Produção

Para usar em produção:

1. Configure um proxy reverso (nginx/apache)
2. Use um gerenciador de processos (PM2)
3. Configure backups automáticos do banco
4. Monitore logs e performance

### Exemplo com PM2:
```bash
npm install -g pm2
pm2 start server.js --name pdv-mercado
pm2 startup
pm2 save
```

## 🔧 Personalização

### Alterar Porta
Modifique a variável `PORT` no arquivo `server.js` ou defina uma variável de ambiente:
```bash
PORT=8080 npm start
```

### Adicionar Categorias
As categorias podem ser adicionadas diretamente no banco ou modificando o script `init-database.js`.

### Customizar Interface
Modifique os arquivos CSS em `public/css/` para personalizar a aparência.

## 🐛 Resolução de Problemas

### Erro de Porta em Uso
```bash
# Linux/Mac
sudo lsof -i :3000
kill -9 <PID>

# Windows
netstat -ano | findstr :3000
taskkill /F /PID <PID>
```

### Problemas com Banco de Dados
```bash
# Recriar o banco
rm database/pdv.db
npm run init-db
```

### Erro de Dependências
```bash
# Limpar cache e reinstalar
rm -rf node_modules package-lock.json
npm install
```

## 🤝 Contribuição

1. Faça um fork do projeto
2. Crie uma branch para sua feature
3. Commit suas mudanças
4. Push para a branch
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo `LICENSE` para mais detalhes.

## 📞 Suporte

Para suporte e dúvidas:
- Abra uma issue no repositório
- Consulte a documentação
- Verifique os logs do sistema

## 🚀 Próximas Funcionalidades

- [ ] Integração com impressoras térmicas
- [ ] Sistema de fidelidade
- [ ] Vendas em modo offline
- [ ] App mobile
- [ ] Integração com TEF
- [ ] Relatórios em PDF
- [ ] Dashboard analítico
- [ ] Sistema de comissões

---

**Desenvolvido com ❤️ para facilitar a gestão do seu negócio!**
