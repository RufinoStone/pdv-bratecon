const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./database/pdv.db');

// Listar todos os produtos
router.get('/', (req, res) => {
    const { ativo = 1, categoria, busca } = req.query;
    
    let query = `
        SELECT p.*, c.nome as categoria_nome 
        FROM produtos p 
        LEFT JOIN categorias c ON p.categoria_id = c.id 
        WHERE p.ativo = ?
    `;
    const params = [ativo];

    if (categoria) {
        query += ' AND p.categoria_id = ?';
        params.push(categoria);
    }

    if (busca) {
        query += ' AND (p.nome LIKE ? OR p.codigo_barras LIKE ?)';
        params.push(`%${busca}%`, `%${busca}%`);
    }

    query += ' ORDER BY p.nome';

    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// Buscar produto por código de barras
router.get('/codigo/:codigo', (req, res) => {
    const codigo = req.params.codigo;
    
    db.get(`
        SELECT p.*, c.nome as categoria_nome 
        FROM produtos p 
        LEFT JOIN categorias c ON p.categoria_id = c.id 
        WHERE p.codigo_barras = ? AND p.ativo = 1
    `, [codigo], (err, row) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!row) {
            res.status(404).json({ erro: 'Produto não encontrado' });
            return;
        }
        res.json(row);
    });
});

// Obter produto por ID
router.get('/:id', (req, res) => {
    const id = req.params.id;
    
    db.get(`
        SELECT p.*, c.nome as categoria_nome 
        FROM produtos p 
        LEFT JOIN categorias c ON p.categoria_id = c.id 
        WHERE p.id = ?
    `, [id], (err, row) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!row) {
            res.status(404).json({ erro: 'Produto não encontrado' });
            return;
        }
        res.json(row);
    });
});

// Criar novo produto
router.post('/', (req, res) => {
    const {
        codigo_barras,
        nome,
        descricao,
        categoria_id,
        preco_custo,
        preco_venda,
        estoque_atual,
        estoque_minimo,
        unidade
    } = req.body;

    if (!nome || !preco_venda) {
        res.status(400).json({ erro: 'Nome e preço de venda são obrigatórios' });
        return;
    }

    db.run(`
        INSERT INTO produtos 
        (codigo_barras, nome, descricao, categoria_id, preco_custo, preco_venda, estoque_atual, estoque_minimo, unidade)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [codigo_barras, nome, descricao, categoria_id, preco_custo, preco_venda, estoque_atual || 0, estoque_minimo || 0, unidade || 'UN'],
    function(err) {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
                res.status(400).json({ erro: 'Código de barras já existe' });
            } else {
                res.status(500).json({ erro: err.message });
            }
            return;
        }
        res.status(201).json({ 
            id: this.lastID, 
            mensagem: 'Produto criado com sucesso' 
        });
    });
});

// Atualizar produto
router.put('/:id', (req, res) => {
    const id = req.params.id;
    const {
        codigo_barras,
        nome,
        descricao,
        categoria_id,
        preco_custo,
        preco_venda,
        estoque_minimo,
        unidade,
        ativo
    } = req.body;

    if (!nome || !preco_venda) {
        res.status(400).json({ erro: 'Nome e preço de venda são obrigatórios' });
        return;
    }

    db.run(`
        UPDATE produtos 
        SET codigo_barras = ?, nome = ?, descricao = ?, categoria_id = ?, 
            preco_custo = ?, preco_venda = ?, estoque_minimo = ?, unidade = ?, ativo = ?
        WHERE id = ?
    `, [codigo_barras, nome, descricao, categoria_id, preco_custo, preco_venda, estoque_minimo, unidade, ativo, id],
    function(err) {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
                res.status(400).json({ erro: 'Código de barras já existe' });
            } else {
                res.status(500).json({ erro: err.message });
            }
            return;
        }
        if (this.changes === 0) {
            res.status(404).json({ erro: 'Produto não encontrado' });
            return;
        }
        res.json({ mensagem: 'Produto atualizado com sucesso' });
    });
});

// Desativar produto
router.delete('/:id', (req, res) => {
    const id = req.params.id;
    
    db.run('UPDATE produtos SET ativo = 0 WHERE id = ?', [id], function(err) {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (this.changes === 0) {
            res.status(404).json({ erro: 'Produto não encontrado' });
            return;
        }
        res.json({ mensagem: 'Produto desativado com sucesso' });
    });
});

module.exports = router;
