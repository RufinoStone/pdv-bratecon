const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./database/pdv.db');

// Listar movimentações de estoque
router.get('/movimentacoes', (req, res) => {
    const { produto_id, tipo, data_inicio, data_fim } = req.query;
    
    let query = `
        SELECT m.*, p.nome as produto_nome, p.codigo_barras, u.nome as usuario_nome
        FROM movimentacoes_estoque m
        LEFT JOIN produtos p ON m.produto_id = p.id
        LEFT JOIN usuarios u ON m.usuario_id = u.id
        WHERE 1=1
    `;
    const params = [];

    if (produto_id) {
        query += ' AND m.produto_id = ?';
        params.push(produto_id);
    }

    if (tipo) {
        query += ' AND m.tipo = ?';
        params.push(tipo);
    }

    if (data_inicio) {
        query += ' AND DATE(m.data_movimentacao) >= ?';
        params.push(data_inicio);
    }

    if (data_fim) {
        query += ' AND DATE(m.data_movimentacao) <= ?';
        params.push(data_fim);
    }

    query += ' ORDER BY m.data_movimentacao DESC';

    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// Produtos com estoque baixo
router.get('/baixo', (req, res) => {
    db.all(`
        SELECT p.*, c.nome as categoria_nome,
               CASE 
                   WHEN p.estoque_atual <= 0 THEN 'SEM_ESTOQUE'
                   WHEN p.estoque_atual <= p.estoque_minimo THEN 'ESTOQUE_BAIXO'
                   ELSE 'OK'
               END as status_estoque
        FROM produtos p
        LEFT JOIN categorias c ON p.categoria_id = c.id
        WHERE p.ativo = 1 AND p.estoque_atual <= p.estoque_minimo
        ORDER BY p.estoque_atual ASC
    `, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// Relatório de estoque geral
router.get('/relatorio', (req, res) => {
    const { categoria_id } = req.query;
    
    let query = `
        SELECT p.*, c.nome as categoria_nome,
               p.estoque_atual * p.preco_custo as valor_estoque_custo,
               p.estoque_atual * p.preco_venda as valor_estoque_venda,
               CASE 
                   WHEN p.estoque_atual <= 0 THEN 'SEM_ESTOQUE'
                   WHEN p.estoque_atual <= p.estoque_minimo THEN 'ESTOQUE_BAIXO'
                   ELSE 'OK'
               END as status_estoque
        FROM produtos p
        LEFT JOIN categorias c ON p.categoria_id = c.id
        WHERE p.ativo = 1
    `;
    const params = [];

    if (categoria_id) {
        query += ' AND p.categoria_id = ?';
        params.push(categoria_id);
    }

    query += ' ORDER BY c.nome, p.nome';

    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }

        // Calcular totais
        const totais = rows.reduce((acc, produto) => {
            acc.total_produtos++;
            acc.valor_total_custo += produto.valor_estoque_custo || 0;
            acc.valor_total_venda += produto.valor_estoque_venda || 0;
            
            if (produto.status_estoque === 'SEM_ESTOQUE') acc.sem_estoque++;
            else if (produto.status_estoque === 'ESTOQUE_BAIXO') acc.estoque_baixo++;
            else acc.estoque_ok++;
            
            return acc;
        }, {
            total_produtos: 0,
            valor_total_custo: 0,
            valor_total_venda: 0,
            sem_estoque: 0,
            estoque_baixo: 0,
            estoque_ok: 0
        });

        res.json({
            produtos: rows,
            totais: totais
        });
    });
});

// Entrada de estoque
router.post('/entrada', (req, res) => {
    const { produto_id, quantidade, motivo, usuario_id } = req.body;

    if (!produto_id || !quantidade || quantidade <= 0 || !usuario_id) {
        res.status(400).json({ erro: 'Produto, quantidade válida e usuário são obrigatórios' });
        return;
    }

    // Verificar se produto existe
    db.get('SELECT * FROM produtos WHERE id = ? AND ativo = 1', [produto_id], (err, produto) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!produto) {
            res.status(404).json({ erro: 'Produto não encontrado' });
            return;
        }

        // Atualizar estoque
        db.run('UPDATE produtos SET estoque_atual = estoque_atual + ? WHERE id = ?', 
            [quantidade, produto_id], function(err) {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }

            // Registrar movimentação
            db.run(`
                INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, motivo, usuario_id)
                VALUES (?, 'entrada', ?, ?, ?)
            `, [produto_id, quantidade, motivo || 'Entrada manual', usuario_id], function(err) {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }

                res.json({ 
                    mensagem: 'Entrada de estoque registrada com sucesso',
                    novo_estoque: produto.estoque_atual + quantidade
                });
            });
        });
    });
});

// Saída de estoque
router.post('/saida', (req, res) => {
    const { produto_id, quantidade, motivo, usuario_id } = req.body;

    if (!produto_id || !quantidade || quantidade <= 0 || !usuario_id) {
        res.status(400).json({ erro: 'Produto, quantidade válida e usuário são obrigatórios' });
        return;
    }

    // Verificar se produto existe e tem estoque suficiente
    db.get('SELECT * FROM produtos WHERE id = ? AND ativo = 1', [produto_id], (err, produto) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!produto) {
            res.status(404).json({ erro: 'Produto não encontrado' });
            return;
        }
        if (produto.estoque_atual < quantidade) {
            res.status(400).json({ erro: 'Estoque insuficiente' });
            return;
        }

        // Atualizar estoque
        db.run('UPDATE produtos SET estoque_atual = estoque_atual - ? WHERE id = ?', 
            [quantidade, produto_id], function(err) {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }

            // Registrar movimentação
            db.run(`
                INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, motivo, usuario_id)
                VALUES (?, 'saida', ?, ?, ?)
            `, [produto_id, quantidade, motivo || 'Saída manual', usuario_id], function(err) {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }

                res.json({ 
                    mensagem: 'Saída de estoque registrada com sucesso',
                    novo_estoque: produto.estoque_atual - quantidade
                });
            });
        });
    });
});

// Ajuste de estoque
router.post('/ajuste', (req, res) => {
    const { produto_id, estoque_novo, motivo, usuario_id } = req.body;

    if (!produto_id || estoque_novo < 0 || !usuario_id) {
        res.status(400).json({ erro: 'Produto, estoque válido e usuário são obrigatórios' });
        return;
    }

    // Verificar se produto existe
    db.get('SELECT * FROM produtos WHERE id = ? AND ativo = 1', [produto_id], (err, produto) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!produto) {
            res.status(404).json({ erro: 'Produto não encontrado' });
            return;
        }

        const diferenca = estoque_novo - produto.estoque_atual;
        
        if (diferenca === 0) {
            res.status(400).json({ erro: 'O estoque já está no valor informado' });
            return;
        }

        // Atualizar estoque
        db.run('UPDATE produtos SET estoque_atual = ? WHERE id = ?', 
            [estoque_novo, produto_id], function(err) {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }

            // Registrar movimentação
            db.run(`
                INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, motivo, usuario_id)
                VALUES (?, 'ajuste', ?, ?, ?)
            `, [produto_id, Math.abs(diferenca), motivo || 'Ajuste de estoque', usuario_id], function(err) {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }

                res.json({ 
                    mensagem: 'Ajuste de estoque realizado com sucesso',
                    estoque_anterior: produto.estoque_atual,
                    estoque_novo: estoque_novo,
                    diferenca: diferenca
                });
            });
        });
    });
});

module.exports = router;
