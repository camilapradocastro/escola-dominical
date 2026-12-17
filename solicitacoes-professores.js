
const listaSolicitacoes = document.getElementById("listaSolicitacoes");
const mensagemVazia = document.getElementById("mensagemVazia");

const totalPendentes = document.getElementById("totalPendentes");
const totalAnalisadas = document.getElementById("totalAnalisadas");

const areaAnalise = document.getElementById("areaAnalise");
const nomeSolicitante = document.getElementById("nomeSolicitante");
const emailSolicitante = document.getElementById("emailSolicitante");
const idSolicitacao = document.getElementById("idSolicitacao");
const professorSelecionado = document.getElementById("professorSelecionado");
const listaTurmas = document.getElementById("listaTurmas");
const mensagemAnalise = document.getElementById("mensagemAnalise");

// Verifica se o usuário é administrador
async function verificarAdministrador() {

    const { data: { user }, error: erroLogin } =
        await supabaseClient.auth.getUser();

    if (erroLogin || !user) {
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

// Abre o formulário de análise
async function abrirAnalise(solicitacao) {

    areaAnalise.hidden = false;

    nomeSolicitante.textContent = solicitacao.nome;
    emailSolicitante.textContent = solicitacao.email;
    idSolicitacao.value = solicitacao.id;

    mensagemAnalise.textContent = "";

    // Carrega professores ativos
    professorSelecionado.innerHTML =
        '<option value="">Selecione um professor</option>';

    const { data: professores, error: erroProfessores } =
        await supabaseClient
            .from("professores")
            .select("id, nome")
            .eq("ativo", true)
            .order("nome");

    if (erroProfessores) {
        console.error(erroProfessores);
        mensagemAnalise.textContent =
            "Erro ao carregar os professores.";
        return;
    }

    professores.forEach(professor => {

    const opcao = document.createElement("option");

    opcao.value = professor.id;
    opcao.textContent = professor.nome;

    // Sugere o cadastro correspondente ao solicitante
    if (
        professor.nome.toLowerCase().includes(
            solicitacao.nome.toLowerCase()
        )
    ) {
        opcao.selected = true;
    }

    professorSelecionado.appendChild(opcao);
});

    // Carrega turmas
    listaTurmas.innerHTML = "";

    const { data: turmas, error: erroTurmas } =
        await supabaseClient
            .from("turmas")
            .select("id, nome")
            .order("nome");

    if (erroTurmas) {
        console.error(erroTurmas);
        mensagemAnalise.textContent =
            "Erro ao carregar as turmas.";
        return;
    }

    turmas.forEach(turma => {

        const label = document.createElement("label");
        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.value = turma.id;
        checkbox.name = "turmasProfessor";

        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(" " + turma.nome));

        listaTurmas.appendChild(label);
        listaTurmas.appendChild(document.createElement("br"));
    });

    areaAnalise.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

// Carrega as solicitações
async function carregarSolicitacoes() {

    listaSolicitacoes.innerHTML = "";

    const { data, error } = await supabaseClient
        .from("solicitacoes_professores")
        .select("id, nome, email, status")
        .order("id", { ascending: false });

    if (error) {
        console.error("Erro ao carregar solicitações:", error);
        mensagemVazia.hidden = false;
        mensagemVazia.textContent =
            "Não foi possível carregar as solicitações.";
        return;
    }

    const pendentes = data.filter(item => item.status === "pendente");
    const analisadas = data.filter(item => item.status !== "pendente");

    totalPendentes.textContent = pendentes.length;
    totalAnalisadas.textContent = analisadas.length;

    if (data.length === 0) {
        mensagemVazia.hidden = false;
        mensagemVazia.textContent =
            "Nenhuma solicitação encontrada.";
        return;
    }

    mensagemVazia.hidden = true;

    data.forEach(solicitacao => {

        const linha = document.createElement("tr");

        const nome = document.createElement("td");
        nome.textContent = solicitacao.nome;

        const email = document.createElement("td");
        email.textContent = solicitacao.email;

        const dataSolicitacao = document.createElement("td");
        dataSolicitacao.textContent = "-";

        const status = document.createElement("td");
        status.textContent = solicitacao.status;

        if (solicitacao.status === "pendente") {
            status.className = "status-pendente";
        } else if (solicitacao.status === "aprovada") {
            status.className = "status-aprovada";
        } else {
            status.className = "status-recusada";
        }

        const acao = document.createElement("td");

        if (solicitacao.status === "pendente") {

            const botao = document.createElement("button");

            botao.textContent = "Analisar";
            botao.className = "botao-analisar";

            botao.addEventListener("click", function() {
                abrirAnalise(solicitacao);
            });

            acao.appendChild(botao);

        } else {
            acao.textContent = "-";
        }

        linha.appendChild(nome);
        linha.appendChild(email);
        linha.appendChild(dataSolicitacao);
        linha.appendChild(status);
        linha.appendChild(acao);

        listaSolicitacoes.appendChild(linha);
    });
}

// Inicialização
async function iniciarPagina() {

    const autorizado = await verificarAdministrador();

    if (!autorizado) return;

    await carregarSolicitacoes();
}

iniciarPagina();
// Botão Aprovar solicitação
document.getElementById("botaoAprovar").addEventListener("click", async function() {

    const professorId = professorSelecionado.value;
    const solicitacaoId = idSolicitacao.value;

    const turmasSelecionadas = Array.from(
        document.querySelectorAll('input[name="turmasProfessor"]:checked')
    ).map(checkbox => checkbox.value);

    if (!professorId) {
        mensagemAnalise.textContent =
            "Selecione o cadastro do professor.";
        return;
    }

    if (turmasSelecionadas.length === 0) {
        mensagemAnalise.textContent =
            "Selecione pelo menos uma turma.";
        return;
    }

    const confirmar = confirm(
        "Deseja realmente aprovar esta solicitação?"
    );

    if (!confirmar) return;

    const { error } = await supabaseClient.rpc(
        "aprovar_solicitacao_professor",
        {
            p_solicitacao_id: solicitacaoId,
            p_professor_id: professorId,
            p_turmas: turmasSelecionadas
        }
    );

    if (error) {
        console.error(error);
        mensagemAnalise.textContent =
            "Erro ao aprovar: " + error.message;
        return;
    }

    alert("Solicitação aprovada com sucesso!");

    areaAnalise.hidden = true;

    await carregarSolicitacoes();
});


// Botão Recusar solicitação
document.getElementById("botaoRecusar").addEventListener("click", async function() {

    const solicitacaoId = idSolicitacao.value;

    const confirmar = confirm(
        "Tem certeza de que deseja recusar esta solicitação?"
    );

    if (!confirmar) return;

    const { error } = await supabaseClient.rpc(
        "recusar_solicitacao_professor",
        {
            p_solicitacao_id: solicitacaoId
        }
    );

    if (error) {
        console.error(error);
        mensagemAnalise.textContent =
            "Erro ao recusar: " + error.message;
        return;
    }

    alert("Solicitação recusada com sucesso!");

    areaAnalise.hidden = true;

    await carregarSolicitacoes();
});


// Botão Cancelar
document.getElementById("botaoCancelar").addEventListener("click", function() {

    areaAnalise.hidden = true;

});