const express = require('express');
const mysql = require('mysql2');

const app = express();
app.use(express.json());

// Conexão com o banco de dados MySQL (XAMPP)
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'social_media_clientes'
});

db.connect((err) => {
  if (err) {
    console.error('Erro ao conectar no MySQL:', err.message);
    return;
  }
  console.log('Conectado ao banco de dados MySQL!');
});

// ==========================================
// ROTAS DE CLIENTES (CRUD Básico)
// ==========================================

app.get('/clientes', (req, res) => {
  db.query('SELECT * FROM clientes', (err, results) => {
    if (err) return res.status(500).json({ erro: err.message });
    res.json(results);
  });
});

app.get('/clientes/:id', (req, res) => {
  const { id } = req.params;
  db.query('SELECT * FROM clientes WHERE id = ?', [id], (err, results) => {
    if (err) return res.status(500).json({ erro: err.message });
    if (results.length === 0) return res.status(404).json({ mensagem: 'Cliente não encontrado.' });
    res.json(results[0]);
  });
});

app.post('/clientes', (req, res) => {
  const { nome, instagram, plano, valor_mensal, dia_pagamento } = req.body;
  const sql = 'INSERT INTO clientes (nome, instagram, plano, valor_mensal, dia_pagamento) VALUES (?, ?, ?, ?, ?)';

  db.query(sql, [nome, instagram, plano, valor_mensal, dia_pagamento], (err, result) => {
    if (err) return res.status(500).json({ erro: err.message });
    res.status(201).json({ id: result.insertId, nome, instagram, plano, valor_mensal, dia_pagamento });
  });
});

app.put('/clientes/:id', (req, res) => {
  const { id } = req.params;
  const { nome, instagram, plano, valor_mensal, dia_pagamento } = req.body;
  const sql = 'UPDATE clientes SET nome = ?, instagram = ?, plano = ?, valor_mensal = ?, dia_pagamento = ? WHERE id = ?';

  db.query(sql, [nome, instagram, plano, valor_mensal, dia_pagamento, id], (err, result) => {
    if (err) return res.status(500).json({ erro: err.message });
    if (result.affectedRows === 0) return res.status(404).json({ mensagem: 'Cliente não encontrado.' });
    res.json({ mensagem: 'Cliente atualizado com sucesso!' });
  });
});

app.delete('/clientes/:id', (req, res) => {
  const { id } = req.params;
  db.query('DELETE FROM clientes WHERE id = ?', [id], (err, result) => {
    if (err) return res.status(500).json({ erro: err.message });
    if (result.affectedRows === 0) return res.status(404).json({ mensagem: 'Cliente não encontrado.' });
    res.json({ mensagem: 'Cliente removido com sucesso!' });
  });
});

// ==========================================
// ROTAS DE DEMANDAS E RELATÓRIO DE COBRANÇA
// ==========================================

// 1. Registrar um serviço executado para um cliente
app.post('/demandas', (req, res) => {
  const { cliente_id, descricao, valor, data_execucao, status_pagamento } = req.body;
  const status = status_pagamento || 'Pendente';
  const sql = 'INSERT INTO demandas (cliente_id, descricao, valor, data_execucao, status_pagamento) VALUES (?, ?, ?, ?, ?)';

  db.query(sql, [cliente_id, descricao, valor, data_execucao, status], (err, result) => {
    if (err) {
      if (err.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(404).json({ mensagem: 'Cliente não encontrado para vincular a demanda.' });
      }
      return res.status(500).json({ erro: err.message });
    }
    res.status(201).json({ id: result.insertId, cliente_id, descricao, valor, data_execucao, status_pagamento: status });
  });
});

// 2. Listar todas as demandas trazendo o nome do cliente (INNER JOIN)
app.get('/demandas', (req, res) => {
  const sql = `
    SELECT demandas.id, clientes.nome AS cliente, demandas.descricao, demandas.valor, demandas.data_execucao, demandas.status_pagamento
    FROM demandas
    INNER JOIN clientes ON demandas.cliente_id = clientes.id
  `;

  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ erro: err.message });
    res.json(results);
  });
});

// 3. Gerar o relatório de cobrança de um cliente específico
app.get('/clientes/:id/relatorio', (req, res) => {
  const { id } = req.params;

  db.query('SELECT * FROM clientes WHERE id = ?', [id], (err, clientes) => {
    if (err) return res.status(500).json({ erro: err.message });
    if (clientes.length === 0) return res.status(404).json({ mensagem: 'Cliente não encontrado.' });

    const cliente = clientes[0];

    db.query('SELECT id, descricao, valor, data_execucao, status_pagamento FROM demandas WHERE cliente_id = ?', [id], (err, demandas) => {
      if (err) return res.status(500).json({ erro: err.message });

      const totalDemandas = demandas.reduce((soma, item) => soma + Number(item.valor), 0);
      const totalGeral = Number(cliente.valor_mensal) + totalDemandas;

      res.json({
        cliente: cliente.nome,
        instagram: cliente.instagram,
        plano_mensal: Number(cliente.valor_mensal).toFixed(2),
        total_servicos_extras: totalDemandas.toFixed(2),
        total_a_cobrar: totalGeral.toFixed(2),
        demandas_executadas: demandas
      });
    });
  });
});

app.listen(3000, () => {
  console.log('Servidor rodando em http://localhost:3000');
});