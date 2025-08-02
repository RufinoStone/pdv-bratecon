const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./database/pdv.db');

// Relatório de vendas por período
router.get('/vendas', (req, res) => {
    const { data_inicio, data_fim, usuario_id, forma_pagamento } = req.query;
    
    let query = `
        SELECT 
            DATE(v.data_venda) as data,
            COUNT(v.id) as total_vendas,
            SUM(v.total) as faturamento,
            SUM(v.desconto) as total_descontos,
            AVG(v.total) as ticket_medio
        FROM vendas v
        WHERE v.status = 'finalizada'
    `;
    const params = [];

    if (data_inicio) {
        query += ' AND DATE(v.data_venda) >= ?';
        params.push(data_inicio);
    }

    if (data_fim) {
        query += ' AND DATE(v.data_venda) <= ?';
        params.push(data_fim);
    }

    if (usuario_id) {
        query += ' AND v.usuario_id = ?';
        params.push(usuario_id);
    }

    if (forma_pagamento) {
        query += ' AND v.forma_pagamento = ?';
        params.push(forma_pagamento);
    }

    query += ' GROUP BY DATE(v.data_venda) ORDER BY data DESC';

    db.all(query, params, (err, vendas) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }

        // Buscar totais gerais
        let queryTotais = `
            SELECT 
                COUNT(v.id) as total_vendas,
                SUM(v.total) as faturamento_total,
                SUM(v.desconto) as desconto_total,
                AVG(v.total) as ticket_medio,
                MIN(v.data_venda) as primeira_venda,
                MAX(v.data_venda) as ultima_venda
            FROM vendas v
            WHERE v.status = 'finalizada'
        `;
        const paramsTotais = [];

        if (data_inicio) {
            queryTotais += ' AND DATE(v.data_venda) >= ?';
            paramsTotais.push(data_inicio);
        }

        if (data_fim) {
            queryTotais += ' AND DATE(v.data_venda) <= ?';
            paramsTotais.push(data_fim);
        }

        if (usuario_id) {
            queryTotais += ' AND v.usuario_id = ?';
            paramsTotais.push(usuario_id);
        }

        if (forma_pagamento) {
            queryTotais += ' AND v.forma_pagamento = ?';
            paramsTotais.push(forma_pagamento);
        }

        db.get(queryTotais, paramsTotais, (err, totais) => {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }

            res.json({
                vendas_por_dia: vendas,
                totais: totais
            });
        });
    });
});

// Produtos mais vendidos
router.get('/produtos-vendidos', (req, res) => {
    const { data_inicio, data_fim, limite = 10 } = req.query;
    
    let query = `
        SELECT 
            p.id,
            p.nome,
            p.codigo_barras,
            SUM(iv.quantidade) as quantidade_vendida,
            SUM(iv.subtotal) as faturamento,
            COUNT(DISTINCT v.id) as vendas_com_produto,
            AVG(iv.preco_unitario) as preco_medio
        FROM itens_venda iv
        JOIN produtos p ON iv.produto_id = p.id
        JOIN vendas v ON iv.venda_id = v.id
        WHERE v.status = 'finalizada'
    `;
    const params = [];

    if (data_inicio) {
        query += ' AND DATE(v.data_venda) >= ?';
        params.push(data_inicio);
    }

    if (data_fim) {
        query += ' AND DATE(v.data_venda) <= ?';
        params.push(data_fim);
    }

    query += ` 
        GROUP BY p.id, p.nome, p.codigo_barras
        ORDER BY quantidade_vendida DESC
        LIMIT ?
    `;
    params.push(parseInt(limite));

    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// Relatório de formas de pagamento
router.get('/formas-pagamento', (req, res) => {
    const { data_inicio, data_fim } = req.query;
    
    let query = `
        SELECT 
            v.forma_pagamento,
            COUNT(v.id) as quantidade_vendas,
            SUM(v.total) as faturamento,
            AVG(v.total) as ticket_medio
        FROM vendas v
        WHERE v.status = 'finalizada'
    `;
    const params = [];

    if (data_inicio) {
        query += ' AND DATE(v.data_venda) >= ?';
        params.push(data_inicio);
    }

    if (data_fim) {
        query += ' AND DATE(v.data_venda) <= ?';
        params.push(data_fim);
    }

    query += ' GROUP BY v.forma_pagamento ORDER BY faturamento DESC';

    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// Relatório de vendedores
router.get('/vendedores', (req, res) => {
    const { data_inicio, data_fim } = req.query;
    
    let query = `
        SELECT 
            u.id,
            u.nome as vendedor,
            COUNT(v.id) as total_vendas,
            SUM(v.total) as faturamento,
            AVG(v.total) as ticket_medio,
            MIN(v.data_venda) as primeira_venda,
            MAX(v.data_venda) as ultima_venda
        FROM vendas v
        JOIN usuarios u ON v.usuario_id = u.id
        WHERE v.status = 'finalizada'
    `;
    const params = [];

    if (data_inicio) {
        query += ' AND DATE(v.data_venda) >= ?';
        params.push(data_inicio);
    }

    if (data_fim) {
        query += ' AND DATE(v.data_venda) <= ?';
        params.push(data_fim);
    }

    query += ' GROUP BY u.id, u.nome ORDER BY faturamento DESC';

    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// Relatório financeiro resumido
router.get('/financeiro', (req, res) => {
    const { data_inicio, data_fim } = req.query;
    
    let queryBase = `
        FROM vendas v
        WHERE v.status = 'finalizada'
    `;
    const params = [];

    if (data_inicio) {
        queryBase += ' AND DATE(v.data_venda) >= ?';
        params.push(data_inicio);
    }

    if (data_fim) {
        queryBase += ' AND DATE(v.data_venda) <= ?';
        params.push(data_fim);
    }

    // Vendas de hoje
    db.get(`
        SELECT 
            COUNT(*) as vendas_hoje,
            COALESCE(SUM(total), 0) as faturamento_hoje
        FROM vendas v
        WHERE v.status = 'finalizada' AND DATE(v.data_venda) = DATE('now')
    `, (err, hoje) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }

        // Vendas do mês
        db.get(`
            SELECT 
                COUNT(*) as vendas_mes,
                COALESCE(SUM(total), 0) as faturamento_mes
            FROM vendas v
            WHERE v.status = 'finalizada' 
            AND strftime('%Y-%m', v.data_venda) = strftime('%Y-%m', 'now')
        `, (err, mes) => {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }

            // Produtos com estoque baixo
            db.get(`
                SELECT COUNT(*) as produtos_estoque_baixo
                FROM produtos p
                WHERE p.ativo = 1 AND p.estoque_atual <= p.estoque_minimo
            `, (err, estoque) => {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }

                // Valor total do estoque
                db.get(`
                    SELECT 
                        COALESCE(SUM(estoque_atual * preco_custo), 0) as valor_estoque_custo,
                        COALESCE(SUM(estoque_atual * preco_venda), 0) as valor_estoque_venda,
                        COUNT(*) as total_produtos_ativos
                    FROM produtos p
                    WHERE p.ativo = 1
                `, (err, valorEstoque) => {
                    if (err) {
                        res.status(500).json({ erro: err.message });
                        return;
                    }

                    res.json({
                        vendas_hoje: hoje.vendas_hoje,
                        faturamento_hoje: hoje.faturamento_hoje,
                        vendas_mes: mes.vendas_mes,
                        faturamento_mes: mes.faturamento_mes,
                        produtos_estoque_baixo: estoque.produtos_estoque_baixo,
                        valor_estoque_custo: valorEstoque.valor_estoque_custo,
                        valor_estoque_venda: valorEstoque.valor_estoque_venda,
                        total_produtos_ativos: valorEstoque.total_produtos_ativos
                    });
                });
            });
        });
    });
});

// Relatório de categorias mais vendidas
router.get('/categorias', (req, res) => {
    const { data_inicio, data_fim } = req.query;
    
    let query = `
        SELECT 
            c.id,
            c.nome as categoria,
            COUNT(DISTINCT p.id) as produtos_diferentes,
            SUM(iv.quantidade) as quantidade_vendida,
            SUM(iv.subtotal) as faturamento
        FROM itens_venda iv
        JOIN produtos p ON iv.produto_id = p.id
        JOIN categorias c ON p.categoria_id = c.id
        JOIN vendas v ON iv.venda_id = v.id
        WHERE v.status = 'finalizada'
    `;
    const params = [];

    if (data_inicio) {
        query += ' AND DATE(v.data_venda) >= ?';
        params.push(data_inicio);
    }

    if (data_fim) {
        query += ' AND DATE(v.data_venda) <= ?';
        params.push(data_fim);
    }

    query += `
        GROUP BY c.id, c.nome
        ORDER BY faturamento DESC
    `;

    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

module.exports = router;
