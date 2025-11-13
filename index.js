const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const session = require("express-session");
const path = require("path");

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));
app.use(session({
  secret: 'sua_chave_secreta_aqui',
  resave: false,
  saveUninitialized: true,
}));

// Middleware para garantir que o corpo da requisição seja JSON apenas para métodos que enviam corpo, exceto /login, /produtos, /movimentacoes
app.use((req, res, next) => {
  if (!['/login', '/produtos', '/movimentacoes'].includes(req.path) && ['POST', 'PUT', 'PATCH'].includes(req.method) && !req.is('application/json')) {
    return res.status(400).json({ erro: 'Content-Type deve ser application/json' });
  }
  next();
});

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

app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "login.html"));
})

app.get("/", (req, res) => {
  if (req.session.usuario) {
    res.sendFile(path.join(__dirname, "index.html"));
  } else {
    res.redirect("/login");
  }
})

// Adicionando rota para login
app.post("/login", (req, res) => {
  const { usuario, password } = req.body;

  if (!usuario || !password) {
    return res.status(400).json({ erro: "Usuário e senha são obrigatórios." });
  }

  const sql = "SELECT * FROM usuarios WHERE usuario = ? AND senha = ?";
  db.query(sql, [usuario, password], (err, results) => {
    if (err) return handleDbError(err, res);

    if (results.length === 0) {
      return res.status(401).json({ erro: "Usuário ou senha inválidos." });
    }

    req.session.user = results[0];
    res.sendFile(path.join(__dirname, "index.html"));
  });
});

app.route("/produtos")
  .get((req, res) => {
    db.query("SELECT * FROM produto", (err, results) => {
      if (err) return handleDbError(err, res);
      res.json(results);
    });
  })

  .post((req, res) => {
    const { nome, marca, volume, tipo_embalagem, aplicacao, estoque = 0, estoque_minimo = 0 } = req.body || {};

    if (!nome || !marca || !volume || !tipo_embalagem || !aplicacao) {
      return res.status(400).json({ erro: "Todos os campos obrigatórios devem ser preenchidos." });
    }

    const sql = `INSERT INTO produto (nome, marca, volume, tipo_embalagem, aplicacao, estoque, estoque_minimo) VALUES (?, ?, ?, ?, ?, ?, ?)`;
    db.query(sql, [nome, marca, volume, tipo_embalagem, aplicacao, estoque, estoque_minimo], (err, result) => {
      if (err) return handleDbError(err, res);
      res.status(201).json({ id: result.insertId, nome });
    });
  });

app.get("/produtos/:id", (req, res) => {
  db.query("SELECT * FROM produto WHERE id = ?", [req.params.id], (err, results) => {
    if (err) return handleDbError(err, res);
    if (!results.length) return res.status(404).json({ erro: "Produto não encontrado" });
    res.json(results[0]);
  });
});

// Adicionei a rota PUT para atualizar produtos na tabela "produtos".
// Esta rota permite atualizar os campos nome, marca, volume, tipo_embalagem, aplicacao, estoque e estoque_minimo de um produto existente.
app.put("/produtos/:id", (req, res) => {
  const { id } = req.params;
  const { nome, marca, volume, tipo_embalagem, aplicacao, estoque, estoque_minimo } = req.body;
  const sql = `UPDATE produto SET nome = ?, marca = ?, volume = ?, tipo_embalagem = ?, aplicacao = ?, estoque = ?, estoque_minimo = ? WHERE id = ?`;
  db.query(sql, [nome, marca, volume, tipo_embalagem, aplicacao, estoque, estoque_minimo, id], (err, result) => {
    if (err) return handleDbError(err, res);
    if (result.affectedRows === 0) return res.status(404).json({ erro: "Produto não encontrado" });
    res.json({ mensagem: "Produto atualizado com sucesso!" });
  });
});

app.route("/movimentacoes")
  .get((req, res) => {
    const sql = `SELECT m.id, p.nome AS produto, m.tipo, m.quantidade, m.data_movimentacao FROM movimentacao m JOIN produto p ON m.produto_id = p.id ORDER BY m.data_movimentacao DESC`;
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
    db.query(`UPDATE produto SET estoque = estoque ${operacao} ? WHERE id = ?`, [quantidade, produto_id], (err) => {
      if (err) return handleDbError(err, res);
      db.query(`INSERT INTO movimentacao (produto_id, tipo, quantidade) VALUES (?, ?, ?)`, [produto_id, tipo, quantidade], (err2) => {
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
    const sqlAtualizarEstoque = `UPDATE produto SET estoque = estoque ${operacao} ? WHERE id = ?`;
    const sqlAtualizarMovimentacao = `UPDATE movimentacao SET produto_id = ?, tipo = ?, quantidade = ? WHERE id = ?`;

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

  const sqlAtualizarEstoque = `UPDATE produto SET estoque = estoque + ? WHERE id = ?`;
  const sqlRegistrarMovimentacao = `INSERT INTO movimentacao (produto_id, tipo, quantidade) VALUES (?, 'entrada', ?)`;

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

  const sqlAtualizarEstoque = `UPDATE produto SET estoque = estoque - ? WHERE id = ?`;
  const sqlRegistrarMovimentacao = `INSERT INTO movimentacao (produto_id, tipo, quantidade) VALUES (?, 'saida', ?)`;

  db.query(sqlAtualizarEstoque, [quantidade, id_produto], (err) => {
    if (err) return handleDbError(err, res);

    db.query(sqlRegistrarMovimentacao, [id_produto, quantidade], (err2) => {
      if (err2) return handleDbError(err2, res);

      res.status(200).json({ mensagem: "Saída registrada com sucesso!" });
    });
  });
});

app.get("/alertas", (req, res) => {
  db.query("SELECT * FROM produto WHERE estoque < estoque_minimo", (err, results) => {
    if (err) return handleDbError(err, res);
    res.json(results);
  });
});

const PORT = 3000;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
