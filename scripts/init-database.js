const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

// Criar diretório do banco se não existir
const dbDir = path.join(__dirname, '..', 'database');
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

const db = new sqlite3.Database('./database/pdv.db');

console.log('Inicializando banco de dados...');

db.serialize(() => {
    // Tabela de usuários
    db.run(`CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        senha VARCHAR(255) NOT NULL,
        tipo VARCHAR(20) DEFAULT 'operador',
        ativo BOOLEAN DEFAULT 1,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Tabela de categorias
    db.run(`CREATE TABLE IF NOT EXISTS categorias (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome VARCHAR(100) NOT NULL,
        descricao TEXT,
        ativo BOOLEAN DEFAULT 1,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Tabela de produtos
    db.run(`CREATE TABLE IF NOT EXISTS produtos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo_barras VARCHAR(50) UNIQUE,
        nome VARCHAR(200) NOT NULL,
        descricao TEXT,
        categoria_id INTEGER,
        preco_custo DECIMAL(10,2),
        preco_venda DECIMAL(10,2) NOT NULL,
        estoque_atual INTEGER DEFAULT 0,
        estoque_minimo INTEGER DEFAULT 0,
        unidade VARCHAR(10) DEFAULT 'UN',
        ativo BOOLEAN DEFAULT 1,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (categoria_id) REFERENCES categorias (id)
    )`);

    // Tabela de vendas
    db.run(`CREATE TABLE IF NOT EXISTS vendas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero_venda INTEGER UNIQUE,
        usuario_id INTEGER NOT NULL,
        cliente_nome VARCHAR(200),
        cliente_cpf VARCHAR(14),
        subtotal DECIMAL(10,2) NOT NULL,
        desconto DECIMAL(10,2) DEFAULT 0,
        total DECIMAL(10,2) NOT NULL,
        forma_pagamento VARCHAR(50) NOT NULL,
        status VARCHAR(20) DEFAULT 'finalizada',
        data_venda DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    )`);

    // Tabela de itens da venda
    db.run(`CREATE TABLE IF NOT EXISTS itens_venda (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        venda_id INTEGER NOT NULL,
        produto_id INTEGER NOT NULL,
        quantidade INTEGER NOT NULL,
        preco_unitario DECIMAL(10,2) NOT NULL,
        subtotal DECIMAL(10,2) NOT NULL,
        FOREIGN KEY (venda_id) REFERENCES vendas (id),
        FOREIGN KEY (produto_id) REFERENCES produtos (id)
    )`);

    // Tabela de movimentações de estoque
    db.run(`CREATE TABLE IF NOT EXISTS movimentacoes_estoque (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        produto_id INTEGER NOT NULL,
        tipo VARCHAR(20) NOT NULL, -- 'entrada', 'saida', 'ajuste'
        quantidade INTEGER NOT NULL,
        motivo VARCHAR(200),
        usuario_id INTEGER NOT NULL,
        data_movimentacao DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (produto_id) REFERENCES produtos (id),
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    )`);

    // Inserir dados iniciais
    console.log('Inserindo dados iniciais...');

    // Usuário administrador padrão
    const bcrypt = require('bcrypt');
    const senhaHash = bcrypt.hashSync('admin123', 10);
    
    db.run(`INSERT OR IGNORE INTO usuarios (nome, email, senha, tipo) 
            VALUES ('Administrador', 'admin@mercado.com', ?, 'admin')`, [senhaHash]);

    // Categorias padrão
    const categorias = [
        'Alimentação',
        'Bebidas',
        'Higiene Pessoal',
        'Limpeza',
        'Congelados',
        'Padaria',
        'Açougue',
        'Hortifruti'
    ];

    categorias.forEach(categoria => {
        db.run(`INSERT OR IGNORE INTO categorias (nome) VALUES (?)`, [categoria]);
    });

    // Produtos de exemplo
    db.get(`SELECT id FROM categorias WHERE nome = 'Alimentação'`, (err, categoria) => {
        if (categoria) {
            const produtos = [
                ['7891234567890', 'Arroz Tipo 1 5kg', 'Arroz branco tipo 1', categoria.id, 12.50, 18.90, 50, 10, 'UN'],
                ['7891234567891', 'Feijão Preto 1kg', 'Feijão preto tipo 1', categoria.id, 4.20, 7.90, 30, 5, 'UN'],
                ['7891234567892', 'Açúcar Cristal 1kg', 'Açúcar cristal refinado', categoria.id, 2.80, 4.50, 40, 8, 'UN'],
                ['7891234567893', 'Óleo de Soja 900ml', 'Óleo de soja refinado', categoria.id, 3.90, 6.20, 25, 5, 'UN']
            ];

            produtos.forEach(produto => {
                db.run(`INSERT OR IGNORE INTO produtos 
                        (codigo_barras, nome, descricao, categoria_id, preco_custo, preco_venda, estoque_atual, estoque_minimo, unidade) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, produto);
            });
        }
    });

    console.log('Banco de dados inicializado com sucesso!');
    console.log('Usuário admin criado: admin@mercado.com / admin123');
});

db.close((err) => {
    if (err) {
        console.error('Erro ao fechar o banco:', err.message);
    } else {
        console.log('Conexão com banco de dados fechada.');
    }
});
