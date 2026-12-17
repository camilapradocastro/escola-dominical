
let alunos = [];
let turmas = [];
let vinculos = [];
let alunoSelecionadoId = null;
let visitantes = [];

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

async function carregarDados() {
    const corpo = document.getElementById("listaAlunos");

    corpo.innerHTML = `
        <tr>
            <td colspan="5">Carregando alunos...</td>
        </tr>
    `;

    const [resultadoAlunos, resultadoTurmas, resultadoVinculos] =
        await Promise.all([
            supabaseClient
                .from("alunos")
                .select("id, nome, nascimento, sexo, ativo")
                .eq("ativo", true)
                .order("nome"),

            supabaseClient
                .from("turmas")
                .select("id, nome")
                .order("nome"),

            supabaseClient
                .from("alunos_turmas")
                .select("aluno_id, turma_id")
                .eq("ativo", true)
        ]);

    if (resultadoAlunos.error) {
        console.error(resultadoAlunos.error);
        corpo.innerHTML = `
            <tr>
                <td colspan="5">Erro ao carregar os alunos.</td>
            </tr>
        `;
        return;
    }

    if (resultadoTurmas.error || resultadoVinculos.error) {
        console.error(resultadoTurmas.error || resultadoVinculos.error);
        corpo.innerHTML = `
            <tr>
                <td colspan="5">Erro ao carregar turmas e vínculos.</td>
            </tr>
        `;
        return;
    }

    alunos = resultadoAlunos.data || [];
    turmas = resultadoTurmas.data || [];
    vinculos = resultadoVinculos.data || [];

    preencherFiltroTurmas();
    atualizarResumo();
    exibirAlunos();
}

function preencherFiltroTurmas() {
    const filtro = document.getElementById("filtroTurma");

    filtro.innerHTML = '<option value="">Todas as turmas</option>';

    turmas.forEach(turma => {
        const opcao = document.createElement("option");
        opcao.value = turma.id;
        opcao.textContent = turma.nome;
        filtro.appendChild(opcao);
    });
}

function atualizarResumo() {
    const alunosComTurma = new Set(
        vinculos.map(vinculo => vinculo.aluno_id)
    );

    document.getElementById("totalAlunos").textContent =
        alunos.length;

    document.getElementById("alunosSemTurma").textContent =
        alunos.filter(aluno => !alunosComTurma.has(aluno.id)).length;
}

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

function formatarNascimento(data) {
    if (!data) return "Não informado";

    const partes = data.split("-");
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function exibirAlunos() {
    const busca = document
        .getElementById("buscarAluno")
        .value
        .trim()
        .toLowerCase();

    const turmaSelecionada =
        document.getElementById("filtroTurma").value;

    const corpo = document.getElementById("listaAlunos");

    const alunosFiltrados = alunos.filter(aluno => {
        const nomeCorresponde =
            aluno.nome.toLowerCase().includes(busca);

        const turmasDoAluno = vinculos.filter(
            vinculo => vinculo.aluno_id === aluno.id
        );

        const turmaCorresponde =
            !turmaSelecionada ||
            turmasDoAluno.some(
                vinculo => vinculo.turma_id === turmaSelecionada
            );

        return nomeCorresponde && turmaCorresponde;
    });

    if (alunosFiltrados.length === 0) {
        corpo.innerHTML = `
            <tr>
                <td colspan="5">Nenhum aluno encontrado.</td>
            </tr>
        `;
        return;
    }

    corpo.innerHTML = alunosFiltrados.map(aluno => {
        const turmasDoAluno = vinculos
            .filter(vinculo => vinculo.aluno_id === aluno.id)
            .map(vinculo => {
                const turma = turmas.find(
                    item => item.id === vinculo.turma_id
                );

                return turma ? turma.nome : "";
            })
            .filter(Boolean);

        const textoTurmas = turmasDoAluno.length
            ? turmasDoAluno.map(escaparHTML).join(", ")
            : "Sem turma";

        return `
            <tr>
                <td>${escaparHTML(aluno.nome)}</td>
                <td>${formatarNascimento(aluno.nascimento)}</td>
                <td>${escaparHTML(aluno.sexo || "Não informado")}</td>
              <td>
    ${
        turmasDoAluno.length === 0
            ? '<span class="status-turma status-sem-turma">Sem turma</span>'
            : `<span class="status-turma status-com-turma">${textoTurmas}</span>`
    }
</td>
               <td>
 <button
    type="button"
    class="btn-gerenciar-turmas"
    onclick="abrirModalTurmas('${aluno.id}')">
    Gerenciar turmas
</button>
</td>
            </tr>
        `;
    }).join("");
}

document.getElementById("buscarAluno")
    .addEventListener("input", exibirAlunos);

document.getElementById("filtroTurma")
    .addEventListener("change", exibirAlunos);

async function iniciarPagina() {
    const autorizado = await verificarAdministrador();

    if (!autorizado) return;

    await carregarDados();
    await carregarVisitantes();

}

iniciarPagina();

function abrirModalTurmas(alunoId) {
    alunoSelecionadoId = alunoId;

    const aluno = alunos.find(item => item.id === alunoId);

    if (!aluno) return;

    document.getElementById("nomeAlunoModal").textContent =
        aluno.nome;

    document.getElementById("mensagemModal").textContent = "";

    atualizarModalTurmas();

    document.getElementById("modalTurmas").style.display = "flex";
}

function fecharModalTurmas() {
    document.getElementById("modalTurmas").style.display = "none";
    alunoSelecionadoId = null;
}

function atualizarModalTurmas() {
    const lista = document.getElementById("listaTurmasAluno");
    const seletor = document.getElementById("selecionarNovaTurma");

    const vinculosDoAluno = vinculos.filter(
        item => item.aluno_id === alunoSelecionadoId
    );

    lista.innerHTML = "";

    if (vinculosDoAluno.length === 0) {
        lista.textContent = "Este aluno ainda não possui turma.";
    }

    vinculosDoAluno.forEach(vinculo => {
        const turma = turmas.find(
            item => item.id === vinculo.turma_id
        );

        if (!turma) return;

        const item = document.createElement("div");
        item.className = "item-turma";

        const nome = document.createElement("span");
        nome.textContent = turma.nome;

        const botao = document.createElement("button");
        botao.type = "button";
        botao.textContent = "Remover";

        botao.addEventListener("click", () => {
            removerTurma(vinculo.turma_id);
        });

        item.appendChild(nome);
        item.appendChild(botao);
        lista.appendChild(item);
    });

    seletor.innerHTML =
        '<option value="">Selecione uma turma</option>';

    const turmasDisponiveis = turmas.filter(turma =>
        !vinculosDoAluno.some(
            vinculo => vinculo.turma_id === turma.id
        )
    );

    turmasDisponiveis.forEach(turma => {
        const opcao = document.createElement("option");
        opcao.value = turma.id;
        opcao.textContent = turma.nome;
        seletor.appendChild(opcao);
    });

    const limiteAtingido = vinculosDoAluno.length >= 2;

    seletor.disabled = limiteAtingido;
    document.getElementById("btnAdicionarTurma").disabled =
        limiteAtingido;

    if (limiteAtingido) {
        document.getElementById("mensagemModal").textContent =
            "Este aluno já está vinculado a duas turmas.";
    }
}

async function adicionarTurma() {
    const turmaId =
        document.getElementById("selecionarNovaTurma").value;

    const mensagem = document.getElementById("mensagemModal");

    if (!turmaId) {
        mensagem.textContent = "Selecione uma turma.";
        return;
    }

    const vinculosDoAluno = vinculos.filter(
        item => item.aluno_id === alunoSelecionadoId
    );

    if (vinculosDoAluno.length >= 2) {
        mensagem.textContent =
            "O limite de duas turmas foi atingido.";
        return;
    }

    const { data, error } = await supabaseClient
        .from("alunos_turmas")
        .insert({
            aluno_id: alunoSelecionadoId,
            turma_id: turmaId,
            ativo: true
        })
        .select("aluno_id, turma_id")
        .single();

    if (error) {
        console.error(error);
        mensagem.textContent =
            "Não foi possível adicionar a turma. Verifique as permissões.";
        return;
    }

    vinculos.push(data);

    atualizarModalTurmas();
    atualizarResumo();
    exibirAlunos();

    mensagem.textContent = "Turma adicionada com sucesso!";
}

async function removerTurma(turmaId) {
    const mensagem = document.getElementById("mensagemModal");

    const confirmar = confirm(
        "Deseja realmente remover este aluno da turma?"
    );

    if (!confirmar) return;

    const { error } = await supabaseClient
        .from("alunos_turmas")
        .delete()
        .eq("aluno_id", alunoSelecionadoId)
        .eq("turma_id", turmaId);

    if (error) {
        console.error(error);
        mensagem.textContent =
            "Não foi possível remover o vínculo.";
        return;
    }

    vinculos = vinculos.filter(item =>
        !(
            item.aluno_id === alunoSelecionadoId &&
            item.turma_id === turmaId
        )
    );

    atualizarModalTurmas();
    atualizarResumo();
    exibirAlunos();

    mensagem.textContent = "Turma removida com sucesso!";
}

document.getElementById("btnAdicionarTurma")
    .addEventListener("click", adicionarTurma);

async function carregarVisitantes() {
    const corpo = document.getElementById("listaVisitantes");

    corpo.innerHTML = `
        <tr>
            <td colspan="4">Carregando visitantes...</td>
        </tr>
    `;

    const { data, error } = await supabaseClient
        .from("visitantes")
        .select("id, nome, nascimento, sexo, aluno_id")
        .is("aluno_id", null)
        .order("nome");

    if (error) {
        console.error("Erro ao carregar visitantes:", error);

        corpo.innerHTML = `
            <tr>
                <td colspan="4">Erro ao carregar visitantes.</td>
            </tr>
        `;
        return;
    }

    visitantes = data || [];

    exibirVisitantes();
}

function exibirVisitantes() {
    const busca = document
        .getElementById("buscarVisitante")
        .value
        .trim()
        .toLowerCase();

    const corpo = document.getElementById("listaVisitantes");

    const filtrados = visitantes.filter(visitante =>
        visitante.nome.toLowerCase().includes(busca)
    );

    if (filtrados.length === 0) {
        corpo.innerHTML = `
            <tr>
                <td colspan="4">Nenhum visitante encontrado.</td>
            </tr>
        `;
        return;
    }

    corpo.innerHTML = filtrados.map(visitante => `
        <tr>
            <td>${escaparHTML(visitante.nome)}</td>
            <td>${formatarNascimento(visitante.nascimento)}</td>
            <td>${escaparHTML(visitante.sexo)}</td>
            <td>
                <button
                    type="button"
                    class="btn-gerenciar-turmas"
                    onclick="abrirModalPromocao('${visitante.id}')">
                    Promover a aluno
                </button>
            </td>
        </tr>
    `).join("");
}

document.getElementById("buscarVisitante")
    .addEventListener("input", exibirVisitantes);


let visitanteSelecionadoId = null;

function abrirModalPromocao(visitanteId) {
    const visitante = visitantes.find(
        item => item.id === visitanteId
    );

    if (!visitante) return;

    visitanteSelecionadoId = visitanteId;

    document.getElementById("nomeVisitanteModal").textContent =
        visitante.nome;

    document.getElementById("mensagemPromocao").textContent = "";

    const areaTurmas = document.getElementById("turmasPromocao");

    areaTurmas.innerHTML = turmas.map(turma => `
        <label class="opcao-turma">
            <input
                type="checkbox"
                name="turmaPromocao"
                value="${turma.id}"
                onchange="validarSelecaoTurmas()"
            >
            ${escaparHTML(turma.nome)}
        </label>
    `).join("");

    document.getElementById("modalPromoverVisitante")
        .style.display = "flex";
}

function fecharModalPromocao() {
    document.getElementById("modalPromoverVisitante")
        .style.display = "none";

    visitanteSelecionadoId = null;
}

function validarSelecaoTurmas() {
    const selecionadas = document.querySelectorAll(
        'input[name="turmaPromocao"]:checked'
    );

    const botao = document.getElementById("btnConfirmarPromocao");

    if (selecionadas.length > 2) {
        selecionadas[selecionadas.length - 1].checked = false;

        document.getElementById("mensagemPromocao").textContent =
            "Você pode selecionar no máximo duas turmas.";
    } else {
        document.getElementById("mensagemPromocao").textContent = "";
    }

    botao.disabled = document.querySelectorAll(
        'input[name="turmaPromocao"]:checked'
    ).length === 0;
}

document.getElementById("btnConfirmarPromocao")
    .addEventListener("click", promoverVisitante);

async function promoverVisitante() {
    const mensagem = document.getElementById("mensagemPromocao");
    const botao = document.getElementById("btnConfirmarPromocao");

    const turmasSelecionadas = Array.from(
        document.querySelectorAll(
            'input[name="turmaPromocao"]:checked'
        )
    ).map(input => input.value);

    if (!visitanteSelecionadoId) {
        mensagem.textContent = "Nenhum visitante selecionado.";
        return;
    }

    if (turmasSelecionadas.length < 1 || turmasSelecionadas.length > 2) {
        mensagem.textContent = "Selecione uma ou duas turmas.";
        return;
    }

    botao.disabled = true;
    botao.textContent = "Promovendo...";

    const { data, error } = await supabaseClient.rpc(
        "promover_visitante_a_aluno",
        {
            p_visitante_id: visitanteSelecionadoId,
            p_turmas_ids: turmasSelecionadas
        }
    );

    if (error) {
        console.error("Erro ao promover visitante:", error);

        mensagem.textContent =
            error.message || "Não foi possível promover o visitante.";

        botao.disabled = false;
        botao.textContent = "Confirmar promoção";
        return;
    }

    fecharModalPromocao();

    await carregarDados();
    await carregarVisitantes();

    alert("Visitante promovido a aluno com sucesso!");

    botao.disabled = false;
    botao.textContent = "Confirmar promoção";
}
