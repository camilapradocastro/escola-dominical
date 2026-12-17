
const formProfessor = document.getElementById("formProfessor");


const nomeProfessor = document.getElementById("nomeProfessor");



const professorGerenciar = document.getElementById("professorGerenciar");
const turmaAdicionar = document.getElementById("turmaAdicionar");
const btnAdicionarTurmaProfessor = document.getElementById("btnAdicionarTurmaProfessor");
const listaTurmasProfessor = document.getElementById("listaTurmasProfessor");
const mensagemTurmasProfessor = document.getElementById("mensagemTurmasProfessor");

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
let vinculosProfessores = [];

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
        .select("id, nome, ativo")
        .order("nome"),

    supabaseClient.from("alunos")
        .select("id, turma_id, ativo"),

    supabaseClient.from("professores_turmas")
        .select("id, professor_id, turma_id, ativo")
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
vinculosProfessores = resultados[3].data || [];
    atualizarTela();
}



// Preenche os campos da nova seção
function carregarGerenciamentoProfessores() {
    professorGerenciar.innerHTML =
        '<option value="">Selecione um professor</option>';

    professores
        .filter(professor => professor.ativo)
        .forEach(professor => {
            const opcao = document.createElement("option");
            opcao.value = professor.id;
            opcao.textContent = professor.nome;
            professorGerenciar.appendChild(opcao);
        });

    turmaAdicionar.innerHTML =
        '<option value="">Selecione uma turma</option>';

    turmas.forEach(turma => {
        const opcao = document.createElement("option");
        opcao.value = turma.id;
        opcao.textContent = turma.nome;
        turmaAdicionar.appendChild(opcao);
    });
}

// Exibe as turmas vinculadas ao professor selecionado
function mostrarTurmasProfessor() {
    listaTurmasProfessor.innerHTML = "";

    const professorId = professorGerenciar.value;

    if (!professorId) {
        listaTurmasProfessor.textContent =
            "Selecione um professor para visualizar suas turmas.";
        return;
    }

    const vinculos = vinculosProfessores.filter(vinculo =>
        vinculo.professor_id === professorId && vinculo.ativo
    );

    if (vinculos.length === 0) {
        listaTurmasProfessor.textContent =
            "Este professor ainda não possui turmas vinculadas.";
        return;
    }

    const titulo = document.createElement("h4");
    titulo.textContent = "Turmas vinculadas:";
    listaTurmasProfessor.appendChild(titulo);

    vinculos.forEach(vinculo => {
        const turma = turmas.find(item =>
            item.id === vinculo.turma_id
        );

        if (!turma) return;

        const item = document.createElement("div");
        item.className = "item-turma-professor";

        const nome = document.createElement("span");
        nome.textContent = turma.nome;

        const botaoRemover = document.createElement("button");
        botaoRemover.type = "button";
        botaoRemover.textContent = "Remover";
        botaoRemover.className = "remover";

        botaoRemover.addEventListener("click", () =>
            removerTurmaProfessor(vinculo.id, turma.nome)
        );

        item.append(nome, botaoRemover);
        listaTurmasProfessor.appendChild(item);
    });
}


// Adicionar turma ao professor
async function adicionarTurmaProfessor() {
    const professorId = professorGerenciar.value;
    const turmaId = turmaAdicionar.value;

    mensagemTurmasProfessor.textContent = "";

    if (!professorId || !turmaId) {
        mensagemTurmasProfessor.textContent =
            "Selecione o professor e a turma.";
        return;
    }

    const jaVinculado = vinculosProfessores.some(vinculo =>
        vinculo.professor_id === professorId &&
        vinculo.turma_id === turmaId &&
        vinculo.ativo
    );

    if (jaVinculado) {
        mensagemTurmasProfessor.textContent =
            "Este professor já está vinculado a essa turma.";
        return;
    }

    btnAdicionarTurmaProfessor.disabled = true;
    mensagemTurmasProfessor.textContent = "Adicionando turma...";

    try {
        const { error } = await supabaseClient
            .from("professores_turmas")
            .insert({
                professor_id: professorId,
                turma_id: turmaId,
                ativo: true
            });

        if (error) throw error;

        mensagemTurmasProfessor.textContent =
            "Turma adicionada com sucesso!";

        mensagemTurmasProfessor.style.color = "#34734A";

        turmaAdicionar.value = "";

        await carregarDados();

    } catch (error) {
        console.error("Erro ao adicionar turma:", error);

        mensagemTurmasProfessor.textContent =
            "Não foi possível adicionar a turma: " + error.message;

        mensagemTurmasProfessor.style.color = "#984D4D";

    } finally {
        btnAdicionarTurmaProfessor.disabled = false;
    }
}

// Remover vínculo do professor com a turma
async function removerTurmaProfessor(vinculoId, nomeTurma) {
    const confirmar = confirm(
        `Deseja remover o vínculo com a turma "${nomeTurma}"?`
    );

    if (!confirmar) return;

    try {
        const { error } = await supabaseClient
            .from("professores_turmas")
            .update({ ativo: false })
            .eq("id", vinculoId);

        if (error) throw error;

        mensagemTurmasProfessor.textContent =
            "Vínculo removido com sucesso!";

        mensagemTurmasProfessor.style.color = "#34734A";

        await carregarDados();

    } catch (error) {
        console.error("Erro ao remover vínculo:", error);

        mensagemTurmasProfessor.textContent =
            "Não foi possível remover o vínculo: " + error.message;

        mensagemTurmasProfessor.style.color = "#984D4D";
    }
}

// Cadastrar ou editar professor
formProfessor.addEventListener("submit", async event => {
    event.preventDefault();

   const nome = nomeProfessor.value.trim();

if (!nome) {
    alert("Digite o nome do professor.");
    return;
}
    const botao = formProfessor.querySelector('button[type="submit"]');
    botao.disabled = true;

    try {
        let resultado;

        if (professorEmEdicao) {
            resultado = await supabaseClient
                .from("professores")
                .update({ nome })
                .eq("id", professorEmEdicao);
        } else {
            resultado = await supabaseClient
                .from("professores")
                .insert({
                    nome,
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



// Exibir professores
function mostrarProfessores() {
    listaProfessores.innerHTML = "";

    const ativos = professores.filter(professor => professor.ativo);

    mensagemProfessores.hidden = ativos.length > 0;

    professores.forEach(professor => {
        const linha = document.createElement("tr");

        const celulaNome = document.createElement("td");
        celulaNome.textContent = professor.nome;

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
        linha.append(celulaNome, celulaAcoes);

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
    carregarGerenciamentoProfessores();
    mostrarProfessores();
    mostrarTurmas();
    mostrarTurmasProfessor();
}

// Inicialização
async function iniciarPagina() {
    const autorizado = await verificarAdministrador();
    if (!autorizado) return;

    await carregarDados();
}
professorGerenciar.addEventListener("change", mostrarTurmasProfessor);
btnAdicionarTurmaProfessor.addEventListener(
    "click",
    adicionarTurmaProfessor
);

iniciarPagina();
