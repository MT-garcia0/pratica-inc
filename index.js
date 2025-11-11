const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");

const app = express();
app.use(cors());
app.use(express.json());


app.use((req, res, next) => {
  console.log("Corpo recebido:", req.body);
  next();
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ erro: "JSON malformado" });
  }
  next();
});

const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: "estoque_produtos",
});

db.connect((err) => {
  if (err) console.error("Erro ao conectar", err);
  else console.log("Conectado ao banco");
});

const handleDbError = (err, res) => res.status(500).json({ erro: err });


app.route("/produtos")
  .get((req, res) => {
    db.query("SELECT * FROM produtos", (err, results) => {
      if (err) return handleDbError(err, res);
      res.json(results);
    });
  })

  .post((req, res) => {
    const { nome, marca, volume, tipo_embalagem, aplicacao, estoque = 0, estoque_minimo = 0 } = req.body;
    const sql = `INSERT INTO produtos (nome, marca, volume, tipo_embalagem, aplicacao, estoque, estoque_minimo) VALUES (?, ?, ?, ?, ?, ?, ?)`;
    db.query(sql, [nome, marca, volume, tipo_embalagem, aplicacao, estoque, estoque_minimo], (err, result) => {
      if (err) return handleDbError(err, res);
      res.status(201).json({ id: result.insertId, nome });
    });
  });

app.get("/produtos", (req, res) => {
  db.query("SELECT * FROM produtos WHERE id = ?", [req.params.id], (err, results) => {
    if (err) return handleDbError(err, res);
    if (!results.length) return res.status(404).json({ erro: "Produto não encontrado" });
    res.json(results[0]);
  });
});

// Adicionei a rota PUT para atualizar produtos na tabela "produtos".
// Esta rota permite atualizar os campos nome, marca, volume, tipo_embalagem, aplicacao, estoque e estoque_minimo de um produto existente.
app.route("/produtos")
  .put((req, res) => {
    const { id } = req.params;
    const { nome, marca, volume, tipo_embalagem, aplicacao, estoque, estoque_minimo } = req.body;
    const sql = `UPDATE produtos SET nome = ?, marca = ?, volume = ?, tipo_embalagem = ?, aplicacao = ?, estoque = ?, estoque_minimo = ?  `;
    db.query(sql, [nome, marca, volume, tipo_embalagem, aplicacao, estoque, estoque_minimo, id], (err, result) => {
      if (err) return handleDbError(err, res);
      if (result.affectedRows === 0) return res.status(404).json({ erro: "Produto não encontrado" });
      res.json({ mensagem: "Produto atualizado com sucesso!" });
    });
  });

app.route("/movimentacoes")
  .get((req, res) => {
    const sql = `SELECT m.id, p.nome AS produto, m.tipo, m.quantidade, m.data_movimentacao FROM movimentacoes m JOIN produtos p ON m.produto_id = p.id ORDER BY m.data_movimentacao DESC`;
    db.query(sql, (err, results) => {
      if (err) return handleDbError(err, res);
      res.json(results);
    });
  })
  .post((req, res) => {
    const { produto_id, tipo, quantidade } = req.body;
    if (!["entrada", "saida"].includes(tipo)) {
      return res.status(400).json({ erro: "Tipo deve ser 'entrada' ou 'saida'" });
    }
    const operacao = tipo === "entrada" ? "+" : "-";
    db.query(`UPDATE produtos SET estoque = estoque ${operacao} ? WHERE id = ?`, [quantidade, produto_id], (err) => {
      if (err) return handleDbError(err, res);
      db.query(`INSERT INTO movimentacoes (produto_id, tipo, quantidade) VALUES (?, ?, ?)`, [produto_id, tipo, quantidade], (err2) => {
        if (err2) return handleDbError(err2, res);
        res.status(201).json({ mensagem: "Movimentação registrada com sucesso!" });
      });
    });
  });

// Ajustei a rota PUT para movimentações para usar "produto_id" corretamente.
// Agora, o estoque será atualizado com base no "produto_id" fornecido no corpo da requisição.
app.route("/movimentacoes/:id")
  .put((req, res) => {
    const { id } = req.params;
    const { produto_id, tipo, quantidade } = req.body;

    if (!produto_id || !["entrada", "saida"].includes(tipo)) {
      return res.status(400).json({ erro: "JSON inválido. Certifique-se de incluir 'id_produto', 'tipo' ('entrada' ou 'saida') e 'quantidade'." });
    }

    const operacao = tipo === "entrada" ? "+" : "-";
    const sqlAtualizarEstoque = `UPDATE produtos SET estoque = estoque ${operacao} ? WHERE id = ?`;
    const sqlAtualizarMovimentacao = `UPDATE movimentacoes SET id_produto = ?, tipo = ?, quantidade = ? WHERE id = ?`;

    db.query(sqlAtualizarEstoque, [quantidade, produto_id], (err) => {
      if (err) return handleDbError(err, res);

      db.query(sqlAtualizarMovimentacao, [produto_id, tipo, quantidade, id], (err2) => {
        if (err2) return handleDbError(err2, res);

        res.json({ mensagem: "Movimentação atualizada com sucesso!" });
      });
    });
  });

// Ajustei as rotas PUT para usar "id_produto" na tabela "movimentacoes" ao registrar movimentações.
// A rota PUT /estoque/entrada adiciona ao estoque do produto especificado.
app.put("/estoque/entrada", (req, res) => {
  const { id_produto, quantidade } = req.body;

  if (!id_produto || !quantidade) {
    return res.status(400).json({ erro: "JSON inválido. Certifique-se de incluir 'id_produto' e 'quantidade'." });
  }

  const sqlAtualizarEstoque = `UPDATE produtos SET estoque = estoque + ? WHERE id_produto = ?`;
  const sqlRegistrarMovimentacao = `INSERT INTO movimentacoes (id_produto, tipo, quantidade) VALUES (?, 'entrada', ?)`;

  db.query(sqlAtualizarEstoque, [quantidade, id_produto], (err) => {
    if (err) return handleDbError(err, res);

    db.query(sqlRegistrarMovimentacao, [id_produto, quantidade], (err2) => {
      if (err2) return handleDbError(err2, res);

      res.status(200).json({ mensagem: "Entrada registrada com sucesso!" });
    });
  });
});

// A rota PUT /estoque/saida subtrai do estoque do produto especificado.
app.put("/estoque/saida", (req, res) => {
  const { id_produto, quantidade } = req.body;

  if (!id_produto || !quantidade) {
    return res.status(400).json({ erro: "JSON inválido. Certifique-se de incluir 'id_produto' e 'quantidade'." });
  }

  const sqlAtualizarEstoque = `UPDATE produtos SET estoque = estoque - ? WHERE id_produto = ?`;
  const sqlRegistrarMovimentacao = `INSERT INTO movimentacoes (id_produto, tipo, quantidade) VALUES (?, 'saida', ?)`;

  db.query(sqlAtualizarEstoque, [quantidade, id_produto], (err) => {
    if (err) return handleDbError(err, res);

    db.query(sqlRegistrarMovimentacao, [id_produto, quantidade], (err2) => {
      if (err2) return handleDbError(err2, res);

      res.status(200).json({ mensagem: "Saída registrada com sucesso!" });
    });
  });
});

app.get("/alertas", (req, res) => {
  db.query("SELECT * FROM produtos WHERE estoque < estoque_minimo", (err, results) => {
    if (err) return handleDbError(err, res);
    res.json(results);
  });
});

const PORT = 3000;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
