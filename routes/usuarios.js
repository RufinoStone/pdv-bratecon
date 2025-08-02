const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');

const db = new sqlite3.Database('./database/pdv.db');

// Listar usuários
router.get('/', (req, res) => {
    const { ativo = 1, tipo } = req.query;
    
    let query = 'SELECT id, nome, email, tipo, ativo, criado_em FROM usuarios WHERE ativo = ?';
    const params = [ativo];

    if (tipo) {
        query += ' AND tipo = ?';
        params.push(tipo);
    }

    query += ' ORDER BY nome';

    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// Obter usuário por ID
router.get('/:id', (req, res) => {
    const id = req.params.id;
    
    db.get('SELECT id, nome, email, tipo, ativo, criado_em FROM usuarios WHERE id = ?', [id], (err, row) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!row) {
            res.status(404).json({ erro: 'Usuário não encontrado' });
            return;
        }
        res.json(row);
    });
});

// Criar novo usuário
router.post('/', (req, res) => {
    const { nome, email, senha, tipo = 'operador' } = req.body;

    if (!nome || !email || !senha) {
        res.status(400).json({ erro: 'Nome, email e senha são obrigatórios' });
        return;
    }

    if (senha.length < 6) {
        res.status(400).json({ erro: 'Senha deve ter pelo menos 6 caracteres' });
        return;
    }

    // Hash da senha
    const senhaHash = bcrypt.hashSync(senha, 10);

    db.run(`
        INSERT INTO usuarios (nome, email, senha, tipo)
        VALUES (?, ?, ?, ?)
    `, [nome, email, senhaHash, tipo], function(err) {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
                res.status(400).json({ erro: 'Email já está em uso' });
            } else {
                res.status(500).json({ erro: err.message });
            }
            return;
        }
        res.status(201).json({ 
            id: this.lastID, 
            mensagem: 'Usuário criado com sucesso' 
        });
    });
});

// Atualizar usuário
router.put('/:id', (req, res) => {
    const id = req.params.id;
    const { nome, email, tipo, ativo } = req.body;

    if (!nome || !email) {
        res.status(400).json({ erro: 'Nome e email são obrigatórios' });
        return;
    }

    db.run(`
        UPDATE usuarios 
        SET nome = ?, email = ?, tipo = ?, ativo = ?
        WHERE id = ?
    `, [nome, email, tipo, ativo, id], function(err) {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
                res.status(400).json({ erro: 'Email já está em uso' });
            } else {
                res.status(500).json({ erro: err.message });
            }
            return;
        }
        if (this.changes === 0) {
            res.status(404).json({ erro: 'Usuário não encontrado' });
            return;
        }
        res.json({ mensagem: 'Usuário atualizado com sucesso' });
    });
});

// Alterar senha
router.put('/:id/senha', (req, res) => {
    const id = req.params.id;
    const { senha_atual, senha_nova } = req.body;

    if (!senha_atual || !senha_nova) {
        res.status(400).json({ erro: 'Senha atual e nova senha são obrigatórias' });
        return;
    }

    if (senha_nova.length < 6) {
        res.status(400).json({ erro: 'Nova senha deve ter pelo menos 6 caracteres' });
        return;
    }

    // Verificar usuário e senha atual
    db.get('SELECT * FROM usuarios WHERE id = ?', [id], (err, usuario) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!usuario) {
            res.status(404).json({ erro: 'Usuário não encontrado' });
            return;
        }

        // Verificar senha atual
        if (!bcrypt.compareSync(senha_atual, usuario.senha)) {
            res.status(400).json({ erro: 'Senha atual incorreta' });
            return;
        }

        // Hash da nova senha
        const novaSenhaHash = bcrypt.hashSync(senha_nova, 10);

        db.run('UPDATE usuarios SET senha = ? WHERE id = ?', [novaSenhaHash, id], function(err) {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }
            res.json({ mensagem: 'Senha alterada com sucesso' });
        });
    });
});

// Login
router.post('/login', (req, res) => {
    const { email, senha } = req.body;

    if (!email || !senha) {
        res.status(400).json({ erro: 'Email e senha são obrigatórios' });
        return;
    }

    db.get('SELECT * FROM usuarios WHERE email = ? AND ativo = 1', [email], (err, usuario) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (!usuario) {
            res.status(401).json({ erro: 'Email ou senha incorretos' });
            return;
        }

        // Verificar senha
        if (!bcrypt.compareSync(senha, usuario.senha)) {
            res.status(401).json({ erro: 'Email ou senha incorretos' });
            return;
        }

        // Remover senha do retorno
        delete usuario.senha;

        res.json({ 
            mensagem: 'Login realizado com sucesso',
            usuario: usuario
        });
    });
});

// Desativar usuário
router.delete('/:id', (req, res) => {
    const id = req.params.id;
    
    db.run('UPDATE usuarios SET ativo = 0 WHERE id = ?', [id], function(err) {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (this.changes === 0) {
            res.status(404).json({ erro: 'Usuário não encontrado' });
            return;
        }
        res.json({ mensagem: 'Usuário desativado com sucesso' });
    });
});

module.exports = router;
