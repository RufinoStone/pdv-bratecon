const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./database/pdv.db');

// Listar vendas
router.get('/', (req, res) => {
    const { data_inicio, data_fim, usuario_id, status = 'finalizada' } = req.query;
    
    let query = `
        SELECT v.*, u.nome as vendedor_nome,
               COUNT(iv.id) as total_itens
        FROM vendas v
        LEFT JOIN usuarios u ON v.usuario_id = u.id
        LEFT JOIN itens_venda iv ON v.id = iv.venda_id
        WHERE v.status = ?
    `;
    const params = [status];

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

    query += ' GROUP BY v.id ORDER BY v.data_venda DESC';

    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// Obter detalhes de uma venda
router.get('/:id', (req, res) => {
    const id = req.params.id;
    
    // Buscar dados da venda
    db.get(`
        SELECT v.*, u.nome as vendedor_nome
        FROM vendas v
        LEFT JOIN usuarios u ON v.usuario_id = u.id
        WHERE v.id = ?
    `, [id], (err, venda) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!venda) {
            res.status(404).json({ erro: 'Venda não encontrada' });
            return;
        }

        // Buscar itens da venda
        db.all(`
            SELECT iv.*, p.nome as produto_nome, p.codigo_barras
            FROM itens_venda iv
            LEFT JOIN produtos p ON iv.produto_id = p.id
            WHERE iv.venda_id = ?
            ORDER BY iv.id
        `, [id], (err, itens) => {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }
            
            res.json({
                ...venda,
                itens: itens
            });
        });
    });
});

// Iniciar nova venda
router.post('/nova', (req, res) => {
    const { usuario_id } = req.body;

    if (!usuario_id) {
        res.status(400).json({ erro: 'ID do usuário é obrigatório' });
        return;
    }

    // Gerar número da venda
    db.get('SELECT MAX(numero_venda) as ultimo_numero FROM vendas', (err, row) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }

        const numeroVenda = (row.ultimo_numero || 0) + 1;

        db.run(`
            INSERT INTO vendas (numero_venda, usuario_id, subtotal, total, forma_pagamento, status)
            VALUES (?, ?, 0, 0, '', 'aberta')
        `, [numeroVenda, usuario_id], function(err) {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }
            
            res.status(201).json({
                id: this.lastID,
                numero_venda: numeroVenda,
                mensagem: 'Venda iniciada com sucesso'
            });
        });
    });
});

// Adicionar item à venda
router.post('/:id/itens', (req, res) => {
    const vendaId = req.params.id;
    const { produto_id, quantidade } = req.body;

    if (!produto_id || !quantidade || quantidade <= 0) {
        res.status(400).json({ erro: 'Produto e quantidade válida são obrigatórios' });
        return;
    }

    // Verificar se a venda existe e está aberta
    db.get('SELECT * FROM vendas WHERE id = ? AND status = "aberta"', [vendaId], (err, venda) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!venda) {
            res.status(404).json({ erro: 'Venda não encontrada ou já finalizada' });
            return;
        }

        // Buscar dados do produto
        db.get('SELECT * FROM produtos WHERE id = ? AND ativo = 1', [produto_id], (err, produto) => {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }
            if (!produto) {
                res.status(404).json({ erro: 'Produto não encontrado' });
                return;
            }

            // Verificar estoque
            if (produto.estoque_atual < quantidade) {
                res.status(400).json({ erro: 'Estoque insuficiente' });
                return;
            }

            const subtotal = produto.preco_venda * quantidade;

            // Verificar se já existe o item na venda
            db.get('SELECT * FROM itens_venda WHERE venda_id = ? AND produto_id = ?', [vendaId, produto_id], (err, itemExistente) => {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }

                if (itemExistente) {
                    // Atualizar quantidade do item existente
                    const novaQuantidade = itemExistente.quantidade + quantidade;
                    const novoSubtotal = produto.preco_venda * novaQuantidade;

                    db.run(`
                        UPDATE itens_venda 
                        SET quantidade = ?, subtotal = ?
                        WHERE id = ?
                    `, [novaQuantidade, novoSubtotal, itemExistente.id], function(err) {
                        if (err) {
                            res.status(500).json({ erro: err.message });
                            return;
                        }
                        atualizarTotalVenda(vendaId, res);
                    });
                } else {
                    // Adicionar novo item
                    db.run(`
                        INSERT INTO itens_venda (venda_id, produto_id, quantidade, preco_unitario, subtotal)
                        VALUES (?, ?, ?, ?, ?)
                    `, [vendaId, produto_id, quantidade, produto.preco_venda, subtotal], function(err) {
                        if (err) {
                            res.status(500).json({ erro: err.message });
                            return;
                        }
                        atualizarTotalVenda(vendaId, res);
                    });
                }
            });
        });
    });
});

// Remover item da venda
router.delete('/:id/itens/:itemId', (req, res) => {
    const vendaId = req.params.id;
    const itemId = req.params.itemId;

    // Verificar se a venda está aberta
    db.get('SELECT * FROM vendas WHERE id = ? AND status = "aberta"', [vendaId], (err, venda) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!venda) {
            res.status(404).json({ erro: 'Venda não encontrada ou já finalizada' });
            return;
        }

        db.run('DELETE FROM itens_venda WHERE id = ? AND venda_id = ?', [itemId, vendaId], function(err) {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }
            if (this.changes === 0) {
                res.status(404).json({ erro: 'Item não encontrado' });
                return;
            }
            atualizarTotalVenda(vendaId, res);
        });
    });
});

// Finalizar venda
router.post('/:id/finalizar', (req, res) => {
    const vendaId = req.params.id;
    const { cliente_nome, cliente_cpf, desconto = 0, forma_pagamento } = req.body;

    if (!forma_pagamento) {
        res.status(400).json({ erro: 'Forma de pagamento é obrigatória' });
        return;
    }

    // Verificar se a venda existe e está aberta
    db.get('SELECT * FROM vendas WHERE id = ? AND status = "aberta"', [vendaId], (err, venda) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!venda) {
            res.status(404).json({ erro: 'Venda não encontrada ou já finalizada' });
            return;
        }

        // Verificar se tem itens
        db.get('SELECT COUNT(*) as total FROM itens_venda WHERE venda_id = ?', [vendaId], (err, resultado) => {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }
            if (resultado.total === 0) {
                res.status(400).json({ erro: 'Não é possível finalizar venda sem itens' });
                return;
            }

            const total = Math.max(0, venda.subtotal - desconto);

            // Atualizar venda
            db.run(`
                UPDATE vendas 
                SET cliente_nome = ?, cliente_cpf = ?, desconto = ?, total = ?, forma_pagamento = ?, status = 'finalizada'
                WHERE id = ?
            `, [cliente_nome, cliente_cpf, desconto, total, forma_pagamento, vendaId], function(err) {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }

                // Atualizar estoque dos produtos
                db.all('SELECT produto_id, quantidade FROM itens_venda WHERE venda_id = ?', [vendaId], (err, itens) => {
                    if (err) {
                        res.status(500).json({ erro: err.message });
                        return;
                    }

                    const promises = itens.map(item => {
                        return new Promise((resolve, reject) => {
                            // Reduzir estoque
                            db.run('UPDATE produtos SET estoque_atual = estoque_atual - ? WHERE id = ?', 
                                [item.quantidade, item.produto_id], (err) => {
                                if (err) reject(err);
                                else {
                                    // Registrar movimentação de estoque
                                    db.run(`
                                        INSERT INTO movimentacoes_estoque 
                                        (produto_id, tipo, quantidade, motivo, usuario_id)
                                        VALUES (?, 'saida', ?, 'Venda #${venda.numero_venda}', ?)
                                    `, [item.produto_id, item.quantidade, venda.usuario_id], (err) => {
                                        if (err) reject(err);
                                        else resolve();
                                    });
                                }
                            });
                        });
                    });

                    Promise.all(promises)
                        .then(() => {
                            res.json({ 
                                mensagem: 'Venda finalizada com sucesso',
                                numero_venda: venda.numero_venda,
                                total: total
                            });
                        })
                        .catch(err => {
                            res.status(500).json({ erro: 'Erro ao atualizar estoque: ' + err.message });
                        });
                });
            });
        });
    });
});

// Cancelar venda
router.post('/:id/cancelar', (req, res) => {
    const vendaId = req.params.id;

    db.get('SELECT * FROM vendas WHERE id = ? AND status = "aberta"', [vendaId], (err, venda) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!venda) {
            res.status(404).json({ erro: 'Venda não encontrada ou já finalizada' });
            return;
        }

        // Remover itens da venda
        db.run('DELETE FROM itens_venda WHERE venda_id = ?', [vendaId], (err) => {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }

            // Atualizar status da venda
            db.run('UPDATE vendas SET status = "cancelada" WHERE id = ?', [vendaId], function(err) {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }
                res.json({ mensagem: 'Venda cancelada com sucesso' });
            });
        });
    });
});

// Função auxiliar para atualizar total da venda
function atualizarTotalVenda(vendaId, res) {
    db.get('SELECT SUM(subtotal) as total FROM itens_venda WHERE venda_id = ?', [vendaId], (err, resultado) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }

        const subtotal = resultado.total || 0;

        db.run('UPDATE vendas SET subtotal = ?, total = ? WHERE id = ?', [subtotal, subtotal, vendaId], function(err) {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }
            res.json({ mensagem: 'Item adicionado com sucesso', subtotal: subtotal });
        });
    });
}

module.exports = router;
