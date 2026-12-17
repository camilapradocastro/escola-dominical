
const formAluno = document.getElementById("formAluno");

const nomeAluno = document.getElementById("nomeAluno");
const turmaAluno = document.getElementById("turmaAluno");
const idAluno = document.getElementById("idAluno");

const listaAlunos = document.getElementById("listaAlunos");
const pesquisaAluno = document.getElementById("pesquisaAluno");

const totalAlunos = document.getElementById("totalAlunos");
const alunosAtivos = document.getElementById("alunosAtivos");

const tituloFormulario = document.getElementById("tituloFormulario");
const btnSalvar = document.getElementById("btnSalvar");
const btnCancelar = document.getElementById("btnCancelar");
const mensagemVazia = document.getElementById("mensagemVazia");

let alunos = [];
let turmas = [];

// Verifica se o usuário está autenticado e é administrador
async function verificarAdministrador() {
    const { data: { user }, error } =
        await supabaseClient.auth.getUser();

    console.log("Usuário autenticado:", user);
    console.log("Erro de autenticação:", error);

    if (error || !user) {
        alert("Sua sessão não foi encontrada. Faça login novamente.");
        window.location.href = "login.html";
        return false;
    }

    const { data: perfil, error: erroPerfil } =
        await supabaseClient
            .from("perfis")
            .select("usuario_id, nome, papel")
            .eq("usuario_id", user.id)
            .maybeSingle();

    console.log("Perfil encontrado:", perfil);
    console.log("Erro ao consultar perfil:", erroPerfil);

    if (erroPerfil) {
        alert("Erro ao consultar seu perfil: " + erroPerfil.message);
        return false;
    }

    if (!perfil || perfil.papel !== "admin") {
        alert("Seu usuário não possui autorização de administrador.");
        return false;
    }

    return true;
}

// Carrega as turmas do banco
async function carregarTurmas() {
    const { data, error } = await supabaseClient
        .from("turmas")
        .select("id, nome")
        .order("nome");

    if (error) {
        console.error("Erro ao carregar turmas:", error);
        alert("Não foi possível carregar as turmas.");
        return;
    }

    turmas = data || [];

    turmaAluno.innerHTML =
        '<option value="">Selecione uma turma</option>';

    turmas.forEach(turma => {
        const opcao = document.createElement("option");
        opcao.value = turma.id;
        opcao.textContent = turma.nome;
        turmaAluno.appendChild(opcao);
    });
}

// Carrega os alunos do banco
async function carregarAlunos() {
    const { data, error } = await supabaseClient
        .from("alunos")
        
.select("id, nome, turma_id, ativo, status")

        .order("nome");

    if (error) {
        console.error("Erro ao carregar alunos:", error);
        alert("Não foi possível carregar os alunos.");
        return;
    }

  
alunos = (data || []).map(aluno => ({
    id: aluno.id,
    nome: aluno.nome,
    turmaId: aluno.turma_id,
    turma: turmas.find(t => t.id === aluno.turma_id)?.nome || "",
    ativo: aluno.ativo,
    status: aluno.ativo ? "Ativo" : (aluno.status || "Pendente")
}));

    mostrarAlunos();
}

// Atualiza os indicadores
function atualizarIndicadores() {
    totalAlunos.textContent = alunos.length;

    const ativos = alunos.filter(
        aluno => aluno.status === "Ativo"
    );

    alunosAtivos.textContent = ativos.length;
}

// Exibe a lista
function mostrarAlunos() {
    const pesquisa = pesquisaAluno.value.trim().toLowerCase();

    const filtrados = alunos.filter(aluno =>
        aluno.nome.toLowerCase().includes(pesquisa)
    );

    listaAlunos.innerHTML = "";

    mensagemVazia.hidden = filtrados.length > 0;

    filtrados.forEach(aluno => {
        const linha = document.createElement("tr");

        const celulaNome = document.createElement("td");
        celulaNome.textContent = aluno.nome;

        const celulaTurma = document.createElement("td");
        celulaTurma.textContent = aluno.turma;

        const celulaStatus = document.createElement("td");

        const etiqueta = document.createElement("span");
        etiqueta.className = aluno.status === "Ativo"
            ? "status ativo"
            : "status inativo";

        etiqueta.textContent = aluno.status;
        celulaStatus.appendChild(etiqueta);

        const celulaAcoes = document.createElement("td");

        const botaoEditar = document.createElement("button");
        botaoEditar.textContent = "Editar";
        botaoEditar.className = "acao-editar";

        botaoEditar.addEventListener("click", () => {
            editarAluno(aluno.id);
        });

        const botaoStatus = document.createElement("button");

        botaoStatus.textContent = aluno.status === "Ativo"
            ? "Inativar"
            : "Ativar";

        botaoStatus.className = aluno.status === "Ativo"
            ? "acao-inativar"
            : "acao-ativar";

        botaoStatus.addEventListener("click", () => {
            alterarStatus(aluno.id);
        });

        celulaAcoes.appendChild(botaoEditar);
        celulaAcoes.appendChild(botaoStatus);

        linha.append(
            celulaNome,
            celulaTurma,
            celulaStatus,
            celulaAcoes
        );

        listaAlunos.appendChild(linha);
    });

    atualizarIndicadores();
}

// Cadastrar ou atualizar aluno
formAluno.addEventListener("submit", async function(event) {
    event.preventDefault();

    const nome = nomeAluno.value.trim();
    const turmaId = turmaAluno.value;

    if (!nome || !turmaId) {
        alert("Preencha todos os campos.");
        return;
    }

    btnSalvar.disabled = true;

    try {
        let resultado;

        if (idAluno.value) {
            resultado = await supabaseClient
                .from("alunos")
                .update({
                    nome: nome,
                    turma_id: turmaId
                })
                .eq("id", idAluno.value);

        } else {
            resultado = await supabaseClient
                .from("alunos")
                .insert({
                    nome: nome,
                    turma_id: turmaId,
                    ativo: true
                });
        }

        if (resultado.error) {
            throw resultado.error;
        }

        alert(idAluno.value
            ? "Cadastro atualizado com sucesso!"
            : "Aluno cadastrado com sucesso!"
        );

        limparFormulario();
        await carregarAlunos();

    } catch (error) {
        console.error("Erro ao salvar aluno:", error);
        alert("Não foi possível salvar. Verifique sua conexão e suas permissões.");
    } finally {
        btnSalvar.disabled = false;
    }
});

// Editar aluno
function editarAluno(id) {
    const aluno = alunos.find(item => item.id === id);

    if (!aluno) return;

    idAluno.value = aluno.id;
    nomeAluno.value = aluno.nome;
    turmaAluno.value = aluno.turmaId;

    tituloFormulario.textContent = "Editar aluno";
    btnSalvar.textContent = "Salvar alterações";

    btnCancelar.hidden = false;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// Ativar ou inativar aluno
async function alterarStatus(id) {
    const aluno = alunos.find(item => item.id === id);

    if (!aluno) return;

    const novoStatus = !aluno.ativo;

    const confirmar = confirm(
        `Deseja realmente ${novoStatus ? "ativar" : "inativar"} o aluno ${aluno.nome}?`
    );

    if (!confirmar) return;

    const { error } = await supabaseClient
        .from("alunos")
        .update({
            ativo: novoStatus,
            status: novoStatus ? "Ativo" : "Inativo"
        })
        .eq("id", id);

    if (error) {
        console.error("Erro ao alterar status:", error);
        alert("Não foi possível alterar a situação do aluno.");
        return;
    }

    await carregarAlunos();

    alert(`Aluno ${novoStatus ? "ativado" : "inativado"} com sucesso!`);
}

// Limpa formulário
function limparFormulario() {
    formAluno.reset();
    idAluno.value = "";

    tituloFormulario.textContent = "Cadastrar novo aluno";
    btnSalvar.textContent = "Cadastrar aluno";

    btnCancelar.hidden = true;
}

btnCancelar.addEventListener("click", limparFormulario);

pesquisaAluno.addEventListener("input", mostrarAlunos);

// Inicialização
async function iniciarPagina() {
    const autorizado = await verificarAdministrador();

    if (!autorizado) return;

    await carregarTurmas();
    await carregarAlunos();
}

iniciarPagina();
