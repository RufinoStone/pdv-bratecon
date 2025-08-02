const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'database', 'pdv.db');
const db = new sqlite3.Database(dbPath);

console.log('Verificando dados do banco...\n');

// Verificar produtos
db.all('SELECT COUNT(*) as total FROM produtos WHERE ativo = 1', (err, rows) => {
    if (err) {
        console.error('Erro ao verificar produtos:', err);
        return;
    }
    console.log('Total de produtos ativos:', rows[0].total);
    
    // Se não há produtos, vamos criar alguns de teste
    if (rows[0].total === 0) {
        console.log('\nCriando produtos de teste...');
        
        // Inserir categoria primeiro
        db.run(`INSERT OR IGNORE INTO categorias (nome, descricao) VALUES ('Alimentação', 'Produtos alimentícios')`, function(err) {
            if (err) {
                console.error('Erro ao criar categoria:', err);
                return;
            }
            
            const categoriaId = this.lastID || 1;
            
            // Inserir produtos de teste
            const produtos = [
                ['65467477', 'Batata', categoriaId, 5.00, 3.50, 0, 5, 1],
                ['78945612', 'Arroz 5kg', categoriaId, 25.90, 20.00, 10, 3, 1],
                ['12345678', 'Feijão 1kg', categoriaId, 8.50, 6.00, 2, 5, 1],
                ['98765432', 'Açúcar 1kg', categoriaId, 4.20, 3.00, 15, 10, 1]
            ];
            
            const insertStmt = db.prepare(`
                INSERT OR IGNORE INTO produtos 
                (codigo_barras, nome, categoria_id, preco_venda, preco_custo, estoque_atual, estoque_minimo, ativo)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `);
            
            produtos.forEach(produto => {
                insertStmt.run(produto, function(err) {
                    if (err) {
                        console.error('Erro ao inserir produto:', err);
                    } else {
                        console.log('Produto inserido:', produto[1]);
                    }
                });
            });
            
            insertStmt.finalize(() => {
                console.log('\nProdutos de teste criados com sucesso!');
                verificarEstoque();
            });
        });
    } else {
        verificarEstoque();
    }
});

function verificarEstoque() {
    // Verificar produtos com estoque baixo
    db.all(`
        SELECT p.nome, p.estoque_atual, p.estoque_minimo,
               CASE 
                   WHEN p.estoque_atual <= 0 THEN 'SEM_ESTOQUE'
                   WHEN p.estoque_atual <= p.estoque_minimo THEN 'ESTOQUE_BAIXO'
                   ELSE 'OK'
               END as status_estoque
        FROM produtos p
        WHERE p.ativo = 1 AND p.estoque_atual <= p.estoque_minimo
        ORDER BY p.estoque_atual ASC
    `, (err, rows) => {
        if (err) {
            console.error('Erro ao verificar estoque baixo:', err);
            return;
        }
        
        console.log('\n=== PRODUTOS COM ESTOQUE BAIXO ===');
        if (rows.length === 0) {
            console.log('Nenhum produto com estoque baixo');
        } else {
            rows.forEach(produto => {
                console.log(`${produto.nome}: ${produto.estoque_atual} (mín: ${produto.estoque_minimo}) - ${produto.status_estoque}`);
            });
        }
        
        // Verificar movimentações
        db.all(`
            SELECT m.*, p.nome as produto_nome
            FROM movimentacoes_estoque m
            LEFT JOIN produtos p ON m.produto_id = p.id
            ORDER BY m.data_movimentacao DESC
            LIMIT 5
        `, (err, rows) => {
            if (err) {
                console.error('Erro ao verificar movimentações:', err);
                return;
            }
            
            console.log('\n=== ÚLTIMAS MOVIMENTAÇÕES ===');
            if (rows.length === 0) {
                console.log('Nenhuma movimentação registrada');
            } else {
                rows.forEach(mov => {
                    console.log(`${mov.produto_nome}: ${mov.tipo} ${mov.quantidade} - ${mov.motivo}`);
                });
            }
            
            db.close(() => {
                console.log('\nVerificação concluída!');
            });
        });
    });
}
