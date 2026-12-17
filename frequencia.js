
const statusChamada = document.getElementById("statusChamada");
const dataChamada = document.getElementById("dataChamada");

const btnAbrir = document.getElementById("btnAbrir");
const btnFechar = document.getElementById("btnFechar");

const cardsTurmas = document.getElementById("cardsTurmas");
const mensagemChamada = document.getElementById("mensagemChamada");
const filtroTurma = document.getElementById("filtroTurma");
const filtroData = document.getElementById("filtroData");
const btnConsultar = document.getElementById("btnConsultar");
const listaFrequencia = document.getElementById("listaFrequencia");
const mensagemFrequencia = document.getElementById("mensagemFrequencia");
let chamadaAtual = null;
let usuarioAtual = null;

// Data local no formato YYYY-MM-DD
function obterDataLocal() {
    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

// Formata data para exibição
function formatarData(data) {
    if (!data) return "-";

    const [ano, mes, dia] = data.split("-");
    return `${dia}/${mes}/${ano}`;
}

// Verifica administrador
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

    usuarioAtual = user;
    return true;
}

// Carrega as seis turmas
async function carregarTurmas() {
    const { data, error } = await supabaseClient
        .from("turmas")
        .select("id, nome")
        .order("nome");

    if (error) {
        console.error("Erro ao carregar turmas:", error);
        mensagemChamada.textContent =
            "Não foi possível carregar as turmas.";
        return;
    }

    cardsTurmas.innerHTML = "";
filtroTurma.innerHTML = '<option value="">Todas as turmas</option>';

data.forEach(turma => {
    const opcao = document.createElement("option");
    opcao.value = turma.id;
    opcao.textContent = turma.nome;
    filtroTurma.appendChild(opcao);
});
    data.forEach(turma => {
        const card = document.createElement("div");
        card.className = "card-turma";

        const titulo = document.createElement("h4");
        titulo.textContent = turma.nome;

        const texto = document.createElement("p");
        texto.textContent = "Participa da chamada geral";

        card.append(titulo, texto);
        cardsTurmas.appendChild(card);
    });
}

// Consulta chamada aberta
async function carregarChamada() {
    const { data, error } = await supabaseClient
        .from("chamadas")
        .select("id, data_aula, aberta, aberta_em, fechada_em")
        .eq("aberta", true)
        .maybeSingle();

    if (error) {
        console.error("Erro ao consultar chamada:", error);
        mensagemChamada.textContent =
            "Não foi possível consultar a chamada.";
        return;
    }

    chamadaAtual = data;

    atualizarTela();
}

// Atualiza a interface
function atualizarTela() {
    if (chamadaAtual) {
        statusChamada.textContent = "Chamada aberta";
        statusChamada.className = "aberta";

        dataChamada.textContent =
            `Data da aula: ${formatarData(chamadaAtual.data_aula)}`;

        btnAbrir.hidden = true;
        btnFechar.hidden = false;

    } else {
        statusChamada.textContent = "Chamada fechada";
        statusChamada.className = "fechada";

        dataChamada.textContent =
            "Nenhuma chamada está aberta no momento.";

        btnAbrir.hidden = false;
        btnFechar.hidden = true;
    }
}

// Abrir chamada geral
btnAbrir.addEventListener("click", async () => {
    const confirmar = confirm(
        "Deseja abrir a chamada para todas as seis turmas?"
    );

    if (!confirmar) return;

    btnAbrir.disabled = true;
    mensagemChamada.textContent = "Abrindo chamada...";

    try {
       const hoje = obterDataLocal();

const { data: chamadaExistente, error: erroBusca } =
    await supabaseClient
        .from("chamadas")
        .select("id, aberta")
        .eq("data_aula", hoje)
        .maybeSingle();

if (erroBusca) throw erroBusca;

let resultado;

if (chamadaExistente) {
    // Reabre a chamada que já existe
    resultado = await supabaseClient
        .from("chamadas")
        .update({
            aberta: true,
            aberta_por: usuarioAtual.id,
            aberta_em: new Date().toISOString(),
            fechada_em: null
        })
        .eq("id", chamadaExistente.id);
} else {
    // Cria uma chamada nova quando ainda não existe
    resultado = await supabaseClient
        .from("chamadas")
        .insert({
            data_aula: hoje,
            aberta: true,
            aberta_por: usuarioAtual.id,
            aberta_em: new Date().toISOString()
        });
}

if (resultado.error) throw resultado.error;

        if (error) throw error;

        mensagemChamada.textContent =
            "Chamada aberta com sucesso!";

        await carregarChamada();

  } catch (error) {
    console.error("Erro ao abrir chamada:", error);

    if (error.code === "23505") {
        mensagemChamada.textContent =
            "Já existe uma chamada registrada para esta data.";
    } else {
        mensagemChamada.textContent =
            "Não foi possível abrir a chamada: " + error.message;
    }
    } finally {
        btnAbrir.disabled = false;
    }
});

// Fechar chamada geral
btnFechar.addEventListener("click", async () => {
    const confirmar = confirm(
        "Deseja fechar a chamada para todas as turmas?"
    );

    if (!confirmar || !chamadaAtual) return;

    btnFechar.disabled = true;
    mensagemChamada.textContent = "Fechando chamada...";

    try {
        const { error } = await supabaseClient
            .from("chamadas")
            .update({
                aberta: false,
                fechada_em: new Date().toISOString()
            })
            .eq("id", chamadaAtual.id)
            .eq("aberta", true);

        if (error) throw error;

        mensagemChamada.textContent =
            "Chamada encerrada com sucesso!";

        await carregarChamada();

    } catch (error) {
        console.error("Erro ao fechar chamada:", error);

        mensagemChamada.textContent =
            "Não foi possível fechar a chamada: " + error.message;

    } finally {
        btnFechar.disabled = false;
    }
});


async function consultarFrequencia() {
    btnConsultar.disabled = true;
    mensagemFrequencia.textContent = "Consultando registros...";
    listaFrequencia.innerHTML = "";

    try {
        const { data, error } = await supabaseClient.rpc(
            "consultar_historico_frequencia_admin"
        );

        if (error) throw error;

        // Aplica os filtros selecionados.
        const registros = (data || []).filter(registro => {
            const correspondeTurma =
                !filtroTurma.value ||
                registro.turma ===
                filtroTurma.options[filtroTurma.selectedIndex].textContent;

            const correspondeData =
                !filtroData.value ||
                registro.data_aula === filtroData.value;

            return correspondeTurma && correspondeData;
        });

        if (registros.length === 0) {
            listaFrequencia.innerHTML = `
                <tr>
                    <td colspan="6">
                        Nenhum registro encontrado.
                    </td>
                </tr>
            `;

            mensagemFrequencia.textContent = "";
            return;
        }

        registros.forEach(registro => {
            const linha = document.createElement("tr");

            const horario = registro.horario_registro
                ? new Date(registro.horario_registro).toLocaleTimeString(
                    "pt-BR",
                    { hour: "2-digit", minute: "2-digit" }
                )
                : "-";

            const valores = [
                registro.aluno,
                registro.turma || "-",
                formatarData(registro.data_aula),
                horario,
                registro.status,
                registro.origem
            ];

            valores.forEach(valor => {
                const celula = document.createElement("td");
                celula.textContent = valor ?? "-";
                linha.appendChild(celula);
            });

            listaFrequencia.appendChild(linha);
        });

        mensagemFrequencia.textContent =
            `${registros.length} registro(s) encontrado(s).`;

    } catch (error) {
        console.error("Erro ao consultar frequência:", error);

        mensagemFrequencia.textContent =
            "Não foi possível carregar as frequências: " + error.message;

        listaFrequencia.innerHTML = `
            <tr>
                <td colspan="6">
                    Erro ao consultar os registros.
                </td>
            </tr>
        `;
    } finally {
        btnConsultar.disabled = false;
    }
}


btnConsultar.addEventListener("click", consultarFrequencia);

// Inicialização
async function iniciarPagina() {
    const autorizado = await verificarAdministrador();

    if (!autorizado) return;

    await carregarTurmas();
    await carregarChamada();
    await consultarFrequencia();
}

iniciarPagina();
