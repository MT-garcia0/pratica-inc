// Função para carregar produtos na tabela
async function carregarProdutos() {
  try {
    const response = await fetch('/produtos');
    const produtos = await response.json();
    const tbody = document.querySelector('#tabelaProdutos tbody');
    tbody.innerHTML = '';
    produtos.forEach(produto => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${produto.id}</td>
        <td>${produto.nome}</td>
        <td>${produto.marca}</td>
        <td>${produto.estoque}</td>
        <td>${produto.estoque_minimo}</td>
        <td>
          <button onclick="editarProduto(${produto.id})">Editar</button>
          <button onclick="deletarProduto(${produto.id})">Deletar</button>
        </td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error('Erro ao carregar produtos:', error);
  }
}

// Função para carregar movimentações
async function carregarMovimentacoes() {
  try {
    const response = await fetch('/movimentacoes');
    const movimentacoes = await response.json();
    // Implementar exibição se houver tabela para movimentações
  } catch (error) {
    console.error('Erro ao carregar movimentações:', error);
  }
}

// Função para carregar alertas
async function carregarAlertas() {
  try {
    const response = await fetch('/alertas');
    const alertas = await response.json();
    const ul = document.querySelector('#alertas');
    ul.innerHTML = '';
    alertas.forEach(alerta => {
      const li = document.createElement('li');
      li.textContent = `${alerta.nome} - Estoque: ${alerta.estoque} (Mínimo: ${alerta.estoque_minimo})`;
      ul.appendChild(li);
    });
  } catch (error) {
    console.error('Erro ao carregar alertas:', error);
  }
}

// Função para carregar opções de produtos no select de movimentação
async function carregarProdutosSelect() {
  try {
    const response = await fetch('/produtos');
    const produtos = await response.json();
    const select = document.querySelector('#produto_id');
    select.innerHTML = '<option value="">Selecione o Produto</option>';
    produtos.forEach(produto => {
      const option = document.createElement('option');
      option.value = produto.id;
      option.textContent = produto.nome;
      select.appendChild(option);
    });
  } catch (error) {
    console.error('Erro ao carregar produtos para select:', error);
  }
}

// Event listener para o formulário de produto
document.querySelector('#formProduto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  const data = Object.fromEntries(formData);
  try {
    const response = await fetch('/produtos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (response.ok) {
      alert('Produto cadastrado com sucesso!');
      carregarProdutos();
      e.target.reset();
    } else {
      const error = await response.json();
      alert('Erro: ' + error.erro);
    }
  } catch (error) {
    console.error('Erro ao cadastrar produto:', error);
  }
});

// Event listener para o formulário de movimentação
document.querySelector('#formMovimentacao').addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  const data = Object.fromEntries(formData);
  try {
    const response = await fetch('/movimentacoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (response.ok) {
      alert('Movimentação registrada com sucesso!');
      carregarProdutos();
      carregarMovimentacoes();
      carregarAlertas();
      e.target.reset();
    } else {
      const error = await response.json();
      alert('Erro: ' + error.erro);
    }
  } catch (error) {
    console.error('Erro ao registrar movimentação:', error);
  }
});

// Função para editar produto (placeholder)
function editarProduto(id) {
  // Implementar edição
  alert('Editar produto ' + id);
}

// Função para deletar produto (placeholder)
function deletarProduto(id) {
  // Implementar deleção
  alert('Deletar produto ' + id);
}

// Carregar dados ao carregar a página
document.addEventListener('DOMContentLoaded', () => {
  carregarProdutos();
  carregarMovimentacoes();
  carregarAlertas();
  carregarProdutosSelect();
});
