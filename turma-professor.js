
const nomeTurma = document.getElementById("nomeTurma");
const listaAlunos = document.getElementById("listaAlunos");
const mensagemAlunos = document.getElementById("mensagemAlunos");
const btnSair = document.getElementById("btnSair");

const seletorChamada = document.getElementById("seletorChamada");
const btnConsultarChamada = document.getElementById("btnConsultarChamada");
const buscarAluno = document.getElementById("buscarAluno");
const btnBuscarAluno = document.getElementById("btnBuscarAluno");
const mensagemBuscaAluno = document.getElementById("mensagemBuscaAluno");
const resultadoBuscaAluno = document.getElementById("resultadoBuscaAluno");

let turmaAtualId = null;
let chamadaAtualId = null;
let alunosAtuais = [];

function escaparHTML(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caractere => ({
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

    if (partes.length !== 3) return "Não informado";

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function formatarData(data) {
    if (!data) return "-";

    const partes = data.split("-");

    if (partes.length !== 3) return data;

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

// Carrega os dados da turma.
async function carregarTurma() {
    try {
        const parametros = new URLSearchParams(window.location.search);
        const turmaId = parametros.get("id");

        if (!turmaId) {
            throw new Error("Turma não informada.");
        }

        const { data: respostaUsuario, error: erroUsuario } =
            await supabaseClient.auth.getUser();

        if (erroUsuario) throw erroUsuario;

        const usuario = respostaUsuario.user;

        if (!usuario) {
            window.location.href = "login-professor.html";
            return;
        }

        // Busca o professor.
        const { data: professor, error: erroProfessor } =
            await supabaseClient
                .from("professores")
                .select("id, nome")
                .eq("usuario_id", usuario.id)
                .eq("ativo", true)
                .maybeSingle();

        if (erroProfessor) throw erroProfessor;

        if (!professor) {
            await supabaseClient.auth.signOut();
            window.location.href = "login-professor.html";
            return;
        }

        // Confere o acesso à turma.
        const { data: vinculo, error: erroVinculo } =
            await supabaseClient
                .from("professores_turmas")
                .select("id")
                .eq("professor_id", professor.id)
                .eq("turma_id", turmaId)
                .eq("ativo", true)
                .maybeSingle();

        if (erroVinculo) throw erroVinculo;

        if (!vinculo) {
            mensagemAlunos.textContent =
                "Você não possui acesso a esta turma.";

            listaAlunos.innerHTML = "";
            nomeTurma.textContent = "Acesso não autorizado";
            return;
        }

        turmaAtualId = turmaId;

        // Busca o nome da turma.
        const { data: turma, error: erroTurma } =
            await supabaseClient
                .from("turmas")
                .select("id, nome")
                .eq("id", turmaId)
                .maybeSingle();

        if (erroTurma) throw erroTurma;

        if (!turma) {
            throw new Error("Não foi possível localizar a turma.");
        }

        nomeTurma.textContent = turma.nome;

    
        // Busca todos os alunos vinculados à turma.
        const { data: dadosAlunos, error: erroAlunos } =
            await supabaseClient.rpc(
                "listar_alunos_turma_professor",
                {
                    p_turma_id: turmaId
                }
            );

        if (erroAlunos) throw erroAlunos;

        // Ajusta os dados para o formato utilizado pela tela.
        let alunos = (dadosAlunos || []).map(aluno => ({
            id: aluno.aluno_id,
            nome: aluno.nome,
            nascimento: aluno.nascimento
        }));

        alunos.sort((a, b) =>
            a.nome.localeCompare(b.nome, "pt-BR")
        );

        alunosAtuais = alunos;

        if (alunos.length === 0) {
            listaAlunos.innerHTML =
                "<p>Não há alunos ativos cadastrados nesta turma.</p>";
            seletorChamada.innerHTML =
                '<option value="">Nenhuma chamada disponível</option>';
            return;
        }


        if (alunos.length === 0) {
            listaAlunos.innerHTML =
                "<p>Não há alunos ativos cadastrados nesta turma.</p>";
            seletorChamada.innerHTML =
                '<option value="">Nenhuma chamada disponível</option>';
            return;
        }

        // Carrega todas as chamadas, abertas e fechadas.
        await carregarChamadas();

    } catch (error) {
        console.error("Erro ao carregar turma:", error);

        mensagemAlunos.textContent =
            "Não foi possível carregar os alunos. " + error.message;

        listaAlunos.innerHTML = "";
    }
}

// Carrega as datas das chamadas.
async function carregarChamadas() {
    mensagemAlunos.textContent = "Carregando chamadas...";

    const { data: chamadas, error } = await supabaseClient
        .from("chamadas")
        .select("id, data_aula, aberta")
        .order("data_aula", { ascending: false });

    if (error) throw error;

    seletorChamada.innerHTML = "";

    if (!chamadas || chamadas.length === 0) {
        seletorChamada.innerHTML =
            '<option value="">Nenhuma aula registrada</option>';

        listaAlunos.innerHTML =
            "<p>Ainda não existem chamadas cadastradas.</p>";

        mensagemAlunos.textContent = "";
        return;
    }

    chamadas.forEach(chamada => {
        const opcao = document.createElement("option");

        opcao.value = chamada.id;
        opcao.textContent =
            formatarData(chamada.data_aula) +
            (chamada.aberta ? " (Chamada aberta)" : " (Fechada)");

        seletorChamada.appendChild(opcao);
    });

    // Seleciona a chamada mais recente.
    chamadaAtualId = chamadas[0].id;
    seletorChamada.value = chamadaAtualId;

    mensagemAlunos.textContent = "";

    await carregarFrequencia();
}

// Consulta a frequência da chamada selecionada.
async function carregarFrequencia() {
    if (!chamadaAtualId || !turmaAtualId) return;

    try {
        mensagemAlunos.textContent = "Consultando frequência...";
        listaAlunos.innerHTML = "";

        const { data: frequencias, error } = await supabaseClient.rpc(
            "buscar_frequencia_professor",
            {
                p_turma_id: turmaAtualId,
                p_chamada_id: chamadaAtualId
            }
        );

        if (error) throw error;
        // Busca visitantes que registraram presença pelo QR Code.
const { data: visitantes, error: erroVisitantes } =
    await supabaseClient.rpc(
        "buscar_visitantes_frequencia_professor",
        {
            p_turma_id: turmaAtualId,
            p_chamada_id: chamadaAtualId
        }
    );

if (erroVisitantes) throw erroVisitantes;

        const mapaFrequencias = new Map(
            (frequencias || []).map(item => [
                item.aluno_id,
                item
            ])
        );

        const totalPresentes = (frequencias || []).filter(
            item => item.status === "presente"
        ).length;

        const totalAusentes = (frequencias || []).filter(
            item => item.status === "ausente"
        ).length;

        const totalNaoMarcados = alunosAtuais.length -
            totalPresentes - totalAusentes;

        const chamadaSelecionada = seletorChamada.options[
            seletorChamada.selectedIndex
        ];

        const dataSelecionada = chamadaSelecionada
            ? chamadaSelecionada.textContent
            : "";

        listaAlunos.innerHTML = `
           <section class="resumo-frequencia">
    <p>Presentes: ${totalPresentes}</p>
    <p>Ausentes: ${totalAusentes}</p>
    <p>Não marcados: ${totalNaoMarcados}</p>
    <p>Visitantes: ${(visitantes || []).length}</p>
</section>
            <p class="data-frequencia">
                <strong>Aula selecionada:</strong>
                ${escaparHTML(dataSelecionada)}
            </p>

            ${alunosAtuais.map(aluno => {
                const frequencia = mapaFrequencias.get(aluno.id);
                const status = frequencia?.status || "nao_marcado";
                const origem = frequencia?.origem || "";

                let textoStatus = "Não marcado";

                if (status === "presente" && origem === "qr") {
                    textoStatus = "Presente · QR Code";
                } else if (status === "presente") {
                    textoStatus = "Presente · Professor";
                } else if (status === "ausente") {
                    textoStatus = "Ausente · Professor";
                }

                return `
                    <article class="card-turma">
                        <h3>${escaparHTML(aluno.nome)}</h3>

                        <p>
                            Nascimento:
                            ${escaparHTML(formatarNascimento(aluno.nascimento))}
                        </p>

                        <p class="status-frequencia">
                            <strong>Frequência:</strong>
                            ${escaparHTML(textoStatus)}
                        </p>

                        <div class="botoes-frequencia">
                            <button
                                type="button"
                                class="btn-presente"
                                data-aluno="${escaparHTML(aluno.id)}"
                                data-status="presente">
                                Presente
                            </button>

                            <button
                                type="button"
                                class="btn-ausente"
                                data-aluno="${escaparHTML(aluno.id)}"
                                data-status="ausente">
                                Ausente
                            </button>
                        </div>
                    </article>
                `;
                       }).join("")}

            <section class="secao-visitantes">
                <h2>Visitantes presentes</h2>

                ${
                    visitantes && visitantes.length > 0
                    ? visitantes.map(visitante => `
                        <article class="card-turma">
                            <h3>
                                ${escaparHTML(visitante.nome)}
                            </h3>

                            <p>
                                <strong>Identificação:</strong>
                                Visitante
                            </p>

                            <p class="status-frequencia">
                                <strong>Frequência:</strong>
                                Presente · QR Code
                            </p>

                            <p>
                                <strong>Horário:</strong>
                                ${
                                    visitante.registrada_em
                                    ? new Date(
                                        visitante.registrada_em
                                    ).toLocaleTimeString("pt-BR", {
                                        hour: "2-digit",
                                        minute: "2-digit"
                                    })
                                    : "-"
                                }
                            </p>
                        </article>
                    `).join("")
                    : "<p>Nenhum visitante registrou presença nesta aula.</p>"
                }
            </section>
        `;

        mensagemAlunos.textContent = "";

        // Ativa os botões de marcação.
        document.querySelectorAll("[data-aluno][data-status]")
            .forEach(botao => {
                botao.addEventListener("click", async () => {
                    await salvarFrequencia(
                        botao.dataset.aluno,
                        botao.dataset.status
                    );
                });
            });

    } catch (error) {
        console.error("Erro ao consultar frequência:", error);

        mensagemAlunos.textContent =
            "Não foi possível consultar a frequência: " + error.message;

        listaAlunos.innerHTML = "";
    }
}

// Salva ou corrige a frequência.
async function salvarFrequencia(alunoId, status) {
    try {
        const botoes = document.querySelectorAll(
            "[data-aluno][data-status]"
        );

        botoes.forEach(botao => botao.disabled = true);

        mensagemAlunos.textContent = "Salvando frequência...";

        const { error } = await supabaseClient.rpc(
            "salvar_frequencia_professor",
            {
                p_chamada_id: chamadaAtualId,
                p_turma_id: turmaAtualId,
                p_aluno_id: alunoId,
                p_status: status
            }
        );

        if (error) throw error;

        mensagemAlunos.textContent =
            "Frequência atualizada com sucesso!";

        await carregarFrequencia();

    } catch (error) {
        console.error("Erro ao salvar frequência:", error);

        mensagemAlunos.textContent =
            "Não foi possível salvar a frequência: " + error.message;

        document.querySelectorAll("[data-aluno][data-status]")
            .forEach(botao => botao.disabled = false);
    }
}

// Consulta outra chamada ao selecionar uma data.
seletorChamada.addEventListener("change", async () => {
    chamadaAtualId = seletorChamada.value;

    if (chamadaAtualId) {
        await carregarFrequencia();
    }
});

// Botão consultar.
btnConsultarChamada.addEventListener("click", async () => {
    chamadaAtualId = seletorChamada.value;

    if (!chamadaAtualId) {
        mensagemAlunos.textContent =
            "Selecione uma data para consultar.";
        return;
    }

    await carregarFrequencia();
});

// Pesquisa alunos disponíveis para inclusão na turma.
async function pesquisarAlunos() {
    const termo = buscarAluno.value.trim();

    if (termo.length < 2) {
        mensagemBuscaAluno.textContent =
            "Digite pelo menos duas letras para pesquisar.";

        resultadoBuscaAluno.innerHTML = "";
        return;
    }

    btnBuscarAluno.disabled = true;
    mensagemBuscaAluno.textContent = "Pesquisando alunos...";
    resultadoBuscaAluno.innerHTML = "";

    try {
        const { data: alunos, error } = await supabaseClient.rpc(
            "buscar_alunos_para_turma_professor",
            {
                p_turma_id: turmaAtualId,
                p_busca: termo
            }
        );

        if (error) throw error;

        if (!alunos || alunos.length === 0) {
            mensagemBuscaAluno.textContent =
                "Nenhum aluno disponível encontrado. Verifique se ele já está em duas turmas.";

            return;
        }

        mensagemBuscaAluno.textContent =
            `${alunos.length} aluno(s) encontrado(s).`;

        resultadoBuscaAluno.innerHTML = alunos.map(aluno => `
            <article class="card-busca-aluno">
                <div>
                    <h3>${escaparHTML(aluno.nome)}</h3>

                    <p>
                        Nascimento:
                        ${escaparHTML(formatarNascimento(aluno.nascimento))}
                    </p>

                    <p>
                        Turmas atuais: ${aluno.turmas_atuais} de 2
                    </p>
                </div>

                <button
                    type="button"
                    class="btn-adicionar-aluno"
                    data-adicionar-aluno="${escaparHTML(aluno.aluno_id)}"
                    data-nome-aluno="${escaparHTML(aluno.nome)}">
                    Adicionar à turma
                </button>
            </article>
        `).join("");

        // Ativa os botões de inclusão.
        resultadoBuscaAluno
            .querySelectorAll("[data-adicionar-aluno]")
            .forEach(botao => {
                botao.addEventListener("click", async () => {
                    await adicionarAluno(
                        botao.dataset.adicionarAluno,
                        botao.dataset.nomeAluno,
                        botao
                    );
                });
            });

    } catch (error) {
        console.error("Erro ao pesquisar alunos:", error);

        mensagemBuscaAluno.textContent =
            "Não foi possível pesquisar: " + error.message;

    } finally {
        btnBuscarAluno.disabled = false;
    }
}


// Adiciona um aluno já cadastrado à turma.
async function adicionarAluno(alunoId, nomeAluno, botao) {
    const confirmar = confirm(
        `Deseja adicionar ${nomeAluno} a esta turma?`
    );

    if (!confirmar) return;

    botao.disabled = true;
    botao.textContent = "Adicionando...";

    try {
        const { data, error } = await supabaseClient.rpc(
            "adicionar_aluno_turma_professor",
            {
                p_turma_id: turmaAtualId,
                p_aluno_id: alunoId
            }
        );

        if (error) throw error;

        mensagemBuscaAluno.textContent =
            data || "Aluno adicionado com sucesso!";

        // Atualiza a lista de alunos da turma.
        await carregarTurma();

        // Atualiza a pesquisa para remover o aluno incluído.
        await pesquisarAlunos();

    } catch (error) {
        console.error("Erro ao adicionar aluno:", error);

        mensagemBuscaAluno.textContent =
            "Não foi possível adicionar o aluno: " + error.message;

        botao.disabled = false;
        botao.textContent = "Adicionar à turma";
    }
}

// Encerra a sessão.
btnSair.addEventListener("click", async function() {
    btnSair.disabled = true;
    btnSair.textContent = "Saindo...";

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        console.error("Erro ao sair:", error);

        mensagemAlunos.textContent =
            "Não foi possível encerrar a sessão.";

        btnSair.disabled = false;
        btnSair.textContent = "Sair";
        return;
    }

    window.location.href = "login-professor.html";
});

btnBuscarAluno.addEventListener("click", pesquisarAlunos);

buscarAluno.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        pesquisarAlunos();
    }
});

carregarTurma();
