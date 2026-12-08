
const formProfessor = document.getElementById("formProfessor");
const formResponsavel = document.getElementById("formResponsavel");

const nomeProfessor = document.getElementById("nomeProfessor");
const nascimentoProfessor = document.getElementById("nascimentoProfessor");

const turmaSelecionada = document.getElementById("turmaSelecionada");
const professorSelecionado = document.getElementById("professorSelecionado");

const listaProfessores = document.getElementById("listaProfessores");
const cardsTurmas = document.getElementById("cardsTurmas");

const totalTurmas = document.getElementById("totalTurmas");
const totalProfessores = document.getElementById("totalProfessores");

const mensagemProfessores = document.getElementById("mensagemProfessores");
const formNovaTurma = document.getElementById("formNovaTurma");
const nomeNovaTurma = document.getElementById("nomeNovaTurma");
const mensagemNovaTurma = document.getElementById("mensagemNovaTurma");
let turmas = [];
let professores = [];
let alunos = [];
let professorEmEdicao = null;

function formatarData(data) {
    if (!data) return "-";

    const [ano, mes, dia] = data.split("-");
    return `${dia}/${mes}/${ano}`;
}

async function verificarAdministrador() {
    const { data: { user }, error } =
        await supabaseClient.auth.getUser();

    if (error || !user) {
        window.location.href = "login.html";
        return false;
    }

    const { data: perfil, error: erroPerfil } =
        await supabaseClient
            .from("perfis")
            .select("papel")
            .eq("usuario_id", user.id)
            .maybeSingle();

    if (erroPerfil || perfil?.papel !== "admin") {
        alert("Acesso permitido somente aos administradores.");
        window.location.href = "login.html";
        return false;
    }

    return true;
}

formNovaTurma.addEventListener("submit", async event => {
    event.preventDefault();

    const nome = nomeNovaTurma.value.trim();

    if (!nome) {
        mensagemNovaTurma.textContent = "Digite o nome da turma.";
        return;
    }

    const duplicada = turmas.some(
        turma => turma.nome.toLowerCase() === nome.toLowerCase()
    );

    if (duplicada) {
        mensagemNovaTurma.textContent =
            "Já existe uma turma com esse nome.";
        return;
    }

    const botao = formNovaTurma.querySelector('button[type="submit"]');
    botao.disabled = true;
    mensagemNovaTurma.textContent = "Cadastrando turma...";

    try {
        const { error } = await supabaseClient
            .from("turmas")
            .insert({ nome });

        if (error) throw error;

        mensagemNovaTurma.textContent =
            "Turma cadastrada com sucesso!";

        mensagemNovaTurma.style.color = "#34734A";
        formNovaTurma.reset();

        await carregarDados();

    } catch (error) {
        console.error("Erro ao cadastrar turma:", error);

        mensagemNovaTurma.textContent =
            "Não foi possível cadastrar: " + error.message;

        mensagemNovaTurma.style.color = "#984D4D";

    } finally {
        botao.disabled = false;
    }
});

// Carrega dados do banco
async function carregarDados() {
    const resultados = await Promise.all([
        supabaseClient.from("turmas")
            .select("id, nome, professor_id")
            .order("nome"),

        supabaseClient.from("professores")
            .select("id, nome, nascimento, ativo")
            .order("nome"),

        supabaseClient.from("alunos")
            .select("id, turma_id, ativo")
    ]);

    const erro = resultados.find(resultado => resultado.error);

    if (erro) {
        console.error("Erro ao carregar dados:", erro.error);
        alert("Não foi possível carregar os dados. Verifique as permissões.");
        return;
    }

    turmas = resultados[0].data || [];
    professores = resultados[1].data || [];
    alunos = resultados[2].data || [];

    atualizarTela();
}

// Preenche o campo de turmas
function carregarTurmas() {
    turmaSelecionada.innerHTML =
        '<option value="">Selecione uma turma</option>';

    turmas.forEach(turma => {
        const opcao = document.createElement("option");
        opcao.value = turma.id;
        opcao.textContent = turma.nome;
        turmaSelecionada.appendChild(opcao);
    });
}

// Preenche professores ativos
function carregarProfessores() {
    professorSelecionado.innerHTML =
        '<option value="">Selecione um professor</option>';

    professores
        .filter(professor => professor.ativo)
        .forEach(professor => {
            const opcao = document.createElement("option");
            opcao.value = professor.id;
            opcao.textContent = professor.nome;
            professorSelecionado.appendChild(opcao);
        });
}

// Cadastrar ou editar professor
formProfessor.addEventListener("submit", async event => {
    event.preventDefault();

    const nome = nomeProfessor.value.trim();
    const nascimento = nascimentoProfessor.value;

    if (!nome || !nascimento) {
        alert("Preencha todos os campos.");
        return;
    }

    const botao = formProfessor.querySelector('button[type="submit"]');
    botao.disabled = true;

    try {
        let resultado;

        if (professorEmEdicao) {
            resultado = await supabaseClient
                .from("professores")
                .update({ nome, nascimento })
                .eq("id", professorEmEdicao);
        } else {
            resultado = await supabaseClient
                .from("professores")
                .insert({
                    nome,
                    nascimento,
                    ativo: true
                });
        }

        if (resultado.error) throw resultado.error;

        alert(professorEmEdicao
            ? "Professor atualizado com sucesso!"
            : "Professor cadastrado com sucesso!");

        professorEmEdicao = null;
        formProfessor.reset();
        botao.textContent = "Cadastrar professor";

        await carregarDados();

    } catch (error) {
        console.error("Erro ao salvar professor:", error);
        alert("Não foi possível salvar o professor: " + error.message);
    } finally {
        botao.disabled = false;
    }
});

// Editar professor
function editarProfessor(id) {
    const professor = professores.find(item => item.id === id);
    if (!professor) return;

    professorEmEdicao = professor.id;

    nomeProfessor.value = professor.nome;
    nascimentoProfessor.value = professor.nascimento;

    formProfessor.querySelector('button[type="submit"]').textContent =
        "Salvar alterações";

    window.scrollTo({ top: 0, behavior: "smooth" });
}

// Inativar ou reativar professor
async function alterarStatusProfessor(id) {
    const professor = professores.find(item => item.id === id);
    if (!professor) return;

    const novoStatus = !professor.ativo;

    const confirmar = confirm(
        `Deseja realmente ${novoStatus ? "reativar" : "inativar"} ${professor.nome}?`
    );

    if (!confirmar) return;

    const { error } = await supabaseClient
        .from("professores")
        .update({ ativo: novoStatus })
        .eq("id", id);

    if (error) {
        console.error("Erro ao alterar professor:", error);
        alert("Não foi possível alterar o professor: " + error.message);
        return;
    }

    // Se inativado, remove sua responsabilidade das turmas
    if (!novoStatus) {
        const { error: erroTurmas } = await supabaseClient
            .from("turmas")
            .update({ professor_id: null })
            .eq("professor_id", id);

        if (erroTurmas) {
            console.error("Erro ao atualizar turmas:", erroTurmas);
            alert("Professor inativado, mas não foi possível atualizar suas turmas: " + erroTurmas.message);
        }
    }

    await carregarDados();
}

// Definir professor responsável
formResponsavel.addEventListener("submit", async event => {
    event.preventDefault();

    const turmaId = turmaSelecionada.value;
    const professorId = professorSelecionado.value;

    if (!turmaId || !professorId) {
        alert("Selecione a turma e o professor.");
        return;
    }

    const { error } = await supabaseClient
        .from("turmas")
        .update({ professor_id: professorId })
        .eq("id", turmaId);

    if (error) {
        console.error("Erro ao definir responsável:", error);
        alert("Não foi possível salvar o responsável: " + error.message);
        return;
    }

    alert("Professor responsável definido com sucesso!");

    formResponsavel.reset();
    await carregarDados();
});

// Exibir professores
function mostrarProfessores() {
    listaProfessores.innerHTML = "";

    const ativos = professores.filter(professor => professor.ativo);

    mensagemProfessores.hidden = ativos.length > 0;

    professores.forEach(professor => {
        const linha = document.createElement("tr");

        const celulaNome = document.createElement("td");
        celulaNome.textContent = professor.nome;

        const celulaNascimento = document.createElement("td");
        celulaNascimento.textContent = formatarData(professor.nascimento);

        const celulaAcoes = document.createElement("td");

        const botaoEditar = document.createElement("button");
        botaoEditar.textContent = "Editar";
        botaoEditar.addEventListener("click", () => editarProfessor(professor.id));

        const botaoStatus = document.createElement("button");
        botaoStatus.textContent = professor.ativo ? "Inativar" : "Reativar";
        botaoStatus.className = "remover";
        botaoStatus.addEventListener("click", () =>
            alterarStatusProfessor(professor.id)
        );

        celulaAcoes.append(botaoEditar, botaoStatus);
        linha.append(celulaNome, celulaNascimento, celulaAcoes);

        listaProfessores.appendChild(linha);
    });
}

// Renomear turma
async function renomearTurma(id) {
    const turma = turmas.find(item => item.id === id);
    if (!turma) return;

    const novoNome = prompt(
        "Digite o novo nome da turma:",
        turma.nome
    );

    if (novoNome === null) return;

    const nome = novoNome.trim();

    if (!nome) {
        alert("O nome da turma não pode ficar vazio.");
        return;
    }

    if (nome === turma.nome) return;

    const confirmar = confirm(
        `Deseja alterar "${turma.nome}" para "${nome}"?`
    );

    if (!confirmar) return;

    const { error } = await supabaseClient
        .from("turmas")
        .update({ nome })
        .eq("id", id);

    if (error) {
        console.error("Erro ao renomear turma:", error);
        alert("Não foi possível renomear a turma: " + error.message);
        return;
    }

    alert("Turma renomeada com sucesso!");
    await carregarDados();
}

// Excluir turma
async function excluirTurma(id) {
    const turma = turmas.find(item => item.id === id);
    if (!turma) return;

    const possuiAlunos = alunos.some(
        aluno => aluno.turma_id === id
    );

    if (possuiAlunos) {
        alert(
            "Não é possível excluir esta turma porque existem alunos vinculados. " +
            "Transfira os alunos para outra turma primeiro."
        );
        return;
    }

    const confirmar = confirm(
        `Tem certeza que deseja excluir a turma "${turma.nome}"? Esta ação não poderá ser desfeita.`
    );

    if (!confirmar) return;

    const { error } = await supabaseClient
        .from("turmas")
        .delete()
        .eq("id", id);

    if (error) {
        console.error("Erro ao excluir turma:", error);
        alert(
            "Não foi possível excluir a turma. Ela pode possuir registros históricos vinculados."
        );
        return;
    }

    alert("Turma excluída com sucesso!");
    await carregarDados();
}

// Exibir turmas e alunos
function mostrarTurmas() {
    cardsTurmas.innerHTML = "";

    turmas.forEach(turma => {
        const professor = professores.find(
            item => item.id === turma.professor_id && item.ativo
        );

        const quantidade = alunos.filter(aluno =>
            aluno.turma_id === turma.id && aluno.ativo
        ).length;

        const card = document.createElement("div");
        card.className = "card-turma";

        const titulo = document.createElement("h4");
        titulo.textContent = turma.nome;

        const textoProfessor = document.createElement("p");
        textoProfessor.textContent = "Professor responsável: ";

        const nomeResponsavel = document.createElement("strong");
        nomeResponsavel.textContent = professor
            ? professor.nome
            : "Não definido";

        textoProfessor.appendChild(nomeResponsavel);

        const textoAlunos = document.createElement("p");
        textoAlunos.textContent = `Alunos ativos: ${quantidade}`;

        
const acoes = document.createElement("div");
acoes.className = "acoes-turma";

const botaoRenomear = document.createElement("button");
botaoRenomear.textContent = "Renomear";
botaoRenomear.className = "botao-editar-turma";
botaoRenomear.addEventListener("click", () =>
    renomearTurma(turma.id)
);

const botaoExcluir = document.createElement("button");
botaoExcluir.textContent = "Excluir";
botaoExcluir.className = "botao-excluir-turma";
botaoExcluir.addEventListener("click", () =>
    excluirTurma(turma.id)
);

acoes.append(botaoRenomear, botaoExcluir);

card.append(titulo, textoProfessor, textoAlunos, acoes);
cardsTurmas.appendChild(card);

    });
}

// Atualiza a página
function atualizarTela() {
    totalTurmas.textContent = turmas.length;
    totalProfessores.textContent =
        professores.filter(professor => professor.ativo).length;

    carregarTurmas();
    carregarProfessores();
    mostrarProfessores();
    mostrarTurmas();
}

// Inicialização
async function iniciarPagina() {
    const autorizado = await verificarAdministrador();
    if (!autorizado) return;

    await carregarDados();
}

iniciarPagina();
