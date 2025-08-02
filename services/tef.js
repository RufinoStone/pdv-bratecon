// Serviço de integração TEF (Transferência Eletrônica de Fundos)
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

class TEFService extends EventEmitter {
    constructor() {
        super();
        this.tefPath = process.env.TEF_PATH || 'C:\\TEF\\';
        this.requestNumber = 1;
        this.isProcessing = false;
        this.currentTransaction = null;
        this.watchInterval = null;
    }

    // Inicializar serviço TEF
    initialize() {
        try {
            // Verificar se o diretório TEF existe
            if (!fs.existsSync(this.tefPath)) {
                throw new Error(`Diretório TEF não encontrado: ${this.tefPath}`);
            }

            console.log('Serviço TEF inicializado com sucesso');
            return true;
        } catch (error) {
            console.error('Erro ao inicializar TEF:', error.message);
            return false;
        }
    }

    // Processar pagamento
    async processarPagamento(dados) {
        if (this.isProcessing) {
            throw new Error('Já existe uma transação em andamento');
        }

        try {
            this.isProcessing = true;
            this.currentTransaction = {
                ...dados,
                sequencial: this.getNextSequencial(),
                status: 'INICIANDO'
            };

            // Gerar arquivo de requisição TEF
            await this.gerarArquivoRequisicao(dados);
            
            // Monitorar resposta
            return await this.monitorarResposta();

        } catch (error) {
            this.isProcessing = false;
            this.currentTransaction = null;
            throw error;
        }
    }

    // Gerar arquivo de requisição TEF
    async gerarArquivoRequisicao(dados) {
        const sequencial = this.currentTransaction.sequencial;
        const nomeArquivo = `IntPos.${sequencial.toString().padStart(3, '0')}`;
        const caminhoArquivo = path.join(this.tefPath, nomeArquivo);

        // Montar conteúdo do arquivo TEF
        const conteudo = this.montarConteudoTEF(dados);

        // Escrever arquivo
        fs.writeFileSync(caminhoArquivo, conteudo, 'utf8');
        
        console.log(`Arquivo TEF criado: ${nomeArquivo}`);
        this.emit('arquivoGerado', nomeArquivo);
    }

    // Montar conteúdo do arquivo TEF
    montarConteudoTEF(dados) {
        const linhas = [];
        
        // Header obrigatório
        linhas.push('000-000 = CRT'); // Identificação do arquivo
        linhas.push(`001-000 = ${dados.valor.toString().padStart(12, '0')}`); // Valor da transação em centavos
        linhas.push(`002-000 = ${dados.tipo || '04'}`); // Tipo de transação (04 = Cartão de Débito, 03 = Cartão de Crédito)
        linhas.push(`003-000 = ${dados.cupom || ''}`); // Número do cupom fiscal
        linhas.push(`004-000 = ${dados.documento || ''}`); // Documento do cliente
        linhas.push(`010-000 = ${dados.nsu || ''}`); // NSU da transação
        linhas.push(`011-000 = ${dados.estabelecimento || ''}`); // Código do estabelecimento
        linhas.push(`012-000 = ${dados.terminal || '001'}`); // Terminal
        linhas.push(`027-000 = ${dados.parcelas || '000'}`); // Número de parcelas
        linhas.push('999-999 = 0'); // Fim do arquivo

        return linhas.join('\r\n') + '\r\n';
    }

    // Monitorar resposta do TEF
    async monitorarResposta() {
        return new Promise((resolve, reject) => {
            const sequencial = this.currentTransaction.sequencial;
            const nomeArquivoResposta = `IntPos.${sequencial.toString().padStart(3, '0')}`;
            const caminhoResposta = path.join(this.tefPath, nomeArquivoResposta);
            
            let tentativas = 0;
            const maxTentativas = 300; // 5 minutos (300 x 1 segundo)

            this.watchInterval = setInterval(() => {
                tentativas++;

                try {
                    // Verificar se arquivo de resposta existe
                    if (fs.existsSync(caminhoResposta)) {
                        const conteudo = fs.readFileSync(caminhoResposta, 'utf8');
                        const resposta = this.interpretarResposta(conteudo);
                        
                        clearInterval(this.watchInterval);
                        this.isProcessing = false;
                        
                        // Limpar arquivos
                        this.limparArquivos(sequencial);
                        
                        if (resposta.aprovada) {
                            this.currentTransaction.status = 'APROVADA';
                            resolve(resposta);
                        } else {
                            this.currentTransaction.status = 'NEGADA';
                            reject(new Error(resposta.mensagem || 'Transação negada'));
                        }
                    }

                    // Timeout
                    if (tentativas >= maxTentativas) {
                        clearInterval(this.watchInterval);
                        this.isProcessing = false;
                        this.currentTransaction.status = 'TIMEOUT';
                        reject(new Error('Timeout na comunicação TEF'));
                    }

                } catch (error) {
                    clearInterval(this.watchInterval);
                    this.isProcessing = false;
                    this.currentTransaction.status = 'ERRO';
                    reject(error);
                }
            }, 1000); // Verificar a cada 1 segundo
        });
    }

    // Interpretar resposta do TEF
    interpretarResposta(conteudo) {
        const linhas = conteudo.split('\r\n').filter(linha => linha.trim());
        const campos = {};

        // Parse dos campos
        linhas.forEach(linha => {
            const match = linha.match(/^(\d{3})-(\d{3})\s*=\s*(.*)$/);
            if (match) {
                const [, campo, subcampo, valor] = match;
                campos[`${campo}-${subcampo}`] = valor.trim();
            }
        });

        // Interpretar resultado
        const resultado = {
            aprovada: campos['009-000'] === '0', // 0 = Aprovada
            codigo: campos['009-000'] || '',
            mensagem: campos['030-000'] || '',
            nsu: campos['012-000'] || '',
            autorizacao: campos['013-000'] || '',
            rede: campos['014-000'] || '',
            bandeira: campos['015-000'] || '',
            agencia: campos['016-000'] || '',
            conta: campos['017-000'] || '',
            cheque: campos['018-000'] || '',
            comprovante_estabelecimento: campos['025-000'] || '',
            comprovante_cliente: campos['026-000'] || '',
            data_hora: campos['022-000'] || '',
            valor: parseInt(campos['003-000'] || '0') / 100
        };

        return resultado;
    }

    // Cancelar transação
    async cancelarTransacao() {
        if (!this.isProcessing) {
            throw new Error('Não há transação em andamento');
        }

        try {
            if (this.watchInterval) {
                clearInterval(this.watchInterval);
            }

            if (this.currentTransaction) {
                this.limparArquivos(this.currentTransaction.sequencial);
                this.currentTransaction.status = 'CANCELADA';
            }

            this.isProcessing = false;
            this.currentTransaction = null;

            this.emit('transacaoCancelada');
            return true;
        } catch (error) {
            console.error('Erro ao cancelar transação:', error);
            return false;
        }
    }

    // Limpar arquivos temporários
    limparArquivos(sequencial) {
        try {
            const nomeArquivo = `IntPos.${sequencial.toString().padStart(3, '0')}`;
            const caminhoArquivo = path.join(this.tefPath, nomeArquivo);
            
            if (fs.existsSync(caminhoArquivo)) {
                fs.unlinkSync(caminhoArquivo);
            }
        } catch (error) {
            console.error('Erro ao limpar arquivos TEF:', error);
        }
    }

    // Obter próximo sequencial
    getNextSequencial() {
        const sequencial = this.requestNumber;
        this.requestNumber = this.requestNumber >= 999 ? 1 : this.requestNumber + 1;
        return sequencial;
    }

    // Status da transação atual
    getStatusTransacao() {
        return this.currentTransaction;
    }

    // Verificar se TEF está disponível
    isDisponivel() {
        return fs.existsSync(this.tefPath) && !this.isProcessing;
    }
}

module.exports = new TEFService();
