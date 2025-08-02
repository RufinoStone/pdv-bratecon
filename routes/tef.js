const express = require('express');
const router = express.Router();
const tefService = require('../services/tef');

// Inicializar TEF
router.post('/inicializar', (req, res) => {
    try {
        const sucesso = tefService.initialize();
        if (sucesso) {
            res.json({ 
                sucesso: true, 
                mensagem: 'TEF inicializado com sucesso',
                disponivel: tefService.isDisponivel()
            });
        } else {
            res.status(500).json({ 
                sucesso: false, 
                erro: 'Falha ao inicializar TEF' 
            });
        }
    } catch (error) {
        res.status(500).json({ 
            sucesso: false, 
            erro: error.message 
        });
    }
});

// Processar pagamento
router.post('/pagamento', async (req, res) => {
    try {
        const { valor, tipo, cupom, documento, parcelas } = req.body;

        // Validações
        if (!valor || valor <= 0) {
            return res.status(400).json({ 
                sucesso: false, 
                erro: 'Valor inválido' 
            });
        }

        if (!['03', '04'].includes(tipo)) {
            return res.status(400).json({ 
                sucesso: false, 
                erro: 'Tipo de transação inválido (03=Crédito, 04=Débito)' 
            });
        }

        // Converter valor para centavos
        const valorCentavos = Math.round(valor * 100);

        const dadosTransacao = {
            valor: valorCentavos,
            tipo: tipo,
            cupom: cupom || '',
            documento: documento || '',
            parcelas: parcelas || '000',
            terminal: '001',
            estabelecimento: process.env.TEF_ESTABELECIMENTO || '000000000000000'
        };

        // Processar pagamento
        const resultado = await tefService.processarPagamento(dadosTransacao);

        res.json({
            sucesso: true,
            transacao: resultado
        });

    } catch (error) {
        res.status(500).json({
            sucesso: false,
            erro: error.message
        });
    }
});

// Cancelar transação atual
router.post('/cancelar', async (req, res) => {
    try {
        const sucesso = await tefService.cancelarTransacao();
        
        if (sucesso) {
            res.json({ 
                sucesso: true, 
                mensagem: 'Transação cancelada com sucesso' 
            });
        } else {
            res.status(500).json({ 
                sucesso: false, 
                erro: 'Falha ao cancelar transação' 
            });
        }
    } catch (error) {
        res.status(500).json({ 
            sucesso: false, 
            erro: error.message 
        });
    }
});

// Status da transação atual
router.get('/status', (req, res) => {
    try {
        const status = tefService.getStatusTransacao();
        res.json({
            sucesso: true,
            status: status,
            disponivel: tefService.isDisponivel()
        });
    } catch (error) {
        res.status(500).json({
            sucesso: false,
            erro: error.message
        });
    }
});

// Verificar disponibilidade do TEF
router.get('/disponivel', (req, res) => {
    try {
        const disponivel = tefService.isDisponivel();
        res.json({
            sucesso: true,
            disponivel: disponivel,
            mensagem: disponivel ? 'TEF disponível' : 'TEF indisponível'
        });
    } catch (error) {
        res.status(500).json({
            sucesso: false,
            erro: error.message
        });
    }
});

module.exports = router;
