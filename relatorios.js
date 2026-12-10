
// Elementos da página
const filtroAluno = document.getElementById("filtroAluno");
const filtroTurma = document.getElementById("filtroTurma");
const filtroMes = document.getElementById("filtroMes");

const resultadoIndividual = document.getElementById("resultadoIndividual");
const resultadoTurma = document.getElementById("resultadoTurma");
const resultadoMensal = document.getElementById("resultadoMensal");

const btnExcelIndividual = document.getElementById("btnExcelIndividual");
const btnExcelTurma = document.getElementById("btnExcelTurma");
const btnExcelMensal = document.getElementById("btnExcelMensal");
const filtroAno = document.getElementById("filtroAno");
const resultadoAnual = document.getElementById("resultadoAnual");
const btnExcelAnual = document.getElementById("btnExcelAnual");
const btnConsultarAnual = document.getElementById("btnConsultarAnual");

let alunos = [];
let turmas = [];
let dadosIndividual = [];
let dadosTurma = [];
let dadosMensal = [];
let resumoMensal = {};
let dadosAnuais = [];
let resumoAnual = {};
let graficosAnuais = [];
// Verifica se o usuário é administrador
async function verificarAdministrador() {
    const { data: { user }, error } = await supabaseClient.auth.getUser();

    if (error || !user) {
        window.location.href = "login.html";
        return false;
    }

    const { data: perfil, error: erroPerfil } = await supabaseClient
        .from("perfis")
        .select("papel")
        .eq("usuario_id", user.id)
        .single();

    if (erroPerfil || !perfil || perfil.papel !== "admin") {
        alert("Acesso permitido somente para administradores.");
        window.location.href = "login.html";
        return false;
    }

    return true;
}

// Carrega alunos e turmas
async function carregarFiltros() {
    const [resultadoAlunos, resultadoTurmas] = await Promise.all([
        supabaseClient
            .from("alunos")
            .select("id, nome, turma_id, ativo")
            .eq("ativo", true)
            .order("nome"),

        supabaseClient
            .from("turmas")
            .select("id, nome")
            .order("nome")
    ]);

    if (resultadoAlunos.error || resultadoTurmas.error) {
        console.error(resultadoAlunos.error || resultadoTurmas.error);
        alert("Não foi possível carregar os alunos e as turmas.");
        return;
    }

    alunos = resultadoAlunos.data || [];
    turmas = resultadoTurmas.data || [];

    filtroAluno.innerHTML = '<option value="">Selecione um aluno</option>';
    filtroTurma.innerHTML = '<option value="">Selecione uma turma</option>';

    alunos.forEach(aluno => {
        const option = document.createElement("option");
        option.value = aluno.id;
        option.textContent = aluno.nome;
        filtroAluno.appendChild(option);
    });

    turmas.forEach(turma => {
        const option = document.createElement("option");
        option.value = turma.id;
        option.textContent = turma.nome;
        filtroTurma.appendChild(option);
    });
}

// Busca todos os registros de presença
async function buscarPresencas() {
    const { data, error } = await supabaseClient
        .from("presencas")
        .select(`
            id,
            aluno_id,
            turma_id,
            registrada_em,
            alunos(nome),
            turmas(nome),
            chamadas(data_aula)
        `)
        .order("registrada_em", { ascending: true });

    if (error) {
        console.error("Erro ao buscar presenças:", error);
        throw error;
    }

    return data || [];
}

// Formata data para exibição
function formatarData(data) {
    if (!data) return "-";

    const partes = data.split("-");
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

// Filtra registros pelo período informado
function filtrarPeriodo(registros, dataInicial, dataFinal) {
    return registros.filter(registro => {
        const data = registro.chamadas?.data_aula;

        if (!data) return false;
        if (dataInicial && data < dataInicial) return false;
        if (dataFinal && data > dataFinal) return false;

        return true;
    });
}

async function calcularResumoMensal(mesSelecionado) {

    const primeiroDia = `${mesSelecionado}-01`;

    const [ano, mes] = mesSelecionado.split("-").map(Number);
    const proximoMes = new Date(ano, mes, 1);
    const limiteMes = [
        proximoMes.getFullYear(),
        String(proximoMes.getMonth() + 1).padStart(2, "0"),
        "01"
    ].join("-");

    // Busca todas as aulas realizadas no mês
    const { data: chamadas, error: erroChamadas } = await supabaseClient
        .from("chamadas")
        .select("id, data_aula")
        .gte("data_aula", primeiroDia)
        .lt("data_aula", limiteMes)
        .order("data_aula");

    if (erroChamadas) throw erroChamadas;

    const totalAlunos = alunos.length;
    const totalAulas = chamadas?.length || 0;

    const totalPossivel = totalAlunos * totalAulas;

    const totalPresencas = dadosMensal.length;

    const percentualGeral = totalPossivel > 0
        ? (totalPresencas / totalPossivel) * 100
        : 0;

    // Calcula frequência por turma
    const frequenciaTurmas = turmas.map(turma => {

        const alunosDaTurma = alunos.filter(
            aluno => aluno.turma_id === turma.id
        );

        const presencasDaTurma = dadosMensal.filter(
            registro => registro.turma_id === turma.id
        );

        const totalPossivelTurma =
            alunosDaTurma.length * totalAulas;

        const percentual = totalPossivelTurma > 0
            ? (presencasDaTurma.length / totalPossivelTurma) * 100
            : 0;

        return {
            turma: turma.nome,
            alunos: alunosDaTurma.length,
            presencas: presencasDaTurma.length,
            percentual: percentual.toFixed(1)
        };
    });

    // Calcula presença por domingo
    
const datasUnicas = [...new Set(
    chamadas.map(chamada => chamada.data_aula)
)];

const frequenciaDomingos = datasUnicas.map(dataAula => {

    const presencasNoDia = dadosMensal.filter(
        registro => registro.chamadas?.data_aula === dataAula
    );

    return {
        data: formatarData(dataAula),
        presencas: presencasNoDia.length
    };
});


    resumoMensal = {
        mes: mesSelecionado,
        totalAlunos,
        totalAulas,
        totalPresencas,
        percentualGeral: percentualGeral.toFixed(1),
        frequenciaTurmas,
        frequenciaDomingos
    };

    return resumoMensal;
}

// Monta uma tabela HTML
async function calcularResumoAnual() {
    const ano = Number(filtroAno.value);

    if (!Number.isInteger(ano) || ano < 2020 || ano > 2100) {
        throw new Error("Informe um ano válido.");
    }

    const registros = await buscarPresencas();

    dadosAnuais = registros.filter(registro => {
        const dataAula = registro.chamadas?.data_aula;
        return dataAula && dataAula.startsWith(`${ano}-`);
    });

    const nomesMeses = [
        "Janeiro", "Fevereiro", "Março", "Abril",
        "Maio", "Junho", "Julho", "Agosto",
        "Setembro", "Outubro", "Novembro", "Dezembro"
    ];

    resumoAnual = nomesMeses.map((mes, indice) => {
        const numeroMes = String(indice + 1).padStart(2, "0");

        const presencas = dadosAnuais.filter(registro => {
            return registro.chamadas.data_aula.slice(5, 7) === numeroMes;
        }).length;

        return {
            mes,
            presencas
        };
    });

     return resumoAnual;
}

function calcularPresencasPorTurma(turmaId) {
    const nomesMeses = resumoAnual.map(item => item.mes);

    return nomesMeses.map((mes, indice) => {
        const numeroMes = String(indice + 1).padStart(2, "0");

        const presencas = dadosAnuais.filter(registro => {
            return (
                registro.turma_id === turmaId &&
                registro.chamadas?.data_aula?.slice(5, 7) === numeroMes
            );
        }).length;

        return {
            mes,
            presencas
        };
    });
}
function renderizarGraficosTurmasAnuais() {
    turmas.forEach((turma, indice) => {
        const dadosTurmaAnual = calcularPresencasPorTurma(turma.id);

        resultadoAnual.insertAdjacentHTML("beforeend", `
            <div class="card-relatorio">
                <h3>${escaparHTML(turma.nome)}</h3>

                <div style="position: relative; width: 100%; height: 300px;">
                    <canvas id="graficoTurmaAnual${indice}"></canvas>
                </div>
            </div>
                `);
        const grafico = new Chart(
            document.getElementById(`graficoTurmaAnual${indice}`),
            {
                type: "bar",
                data: {
                    labels: dadosTurmaAnual.map(item => item.mes),
                    datasets: [{
                        label: "Quantidade de presenças",
                        data: dadosTurmaAnual.map(item => item.presencas),
                        backgroundColor: "#984D4D",
                        borderColor: "#783C3C",
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                precision: 0
                            },
                            title: {
                                display: true,
                                text: "Quantidade de presenças"
                            }
                        },
                        x: {
                            title: {
                                display: true,
                                text: "Meses"
                            }
                        }
                    },
                    plugins: {
                        legend: {
                            display: false
                        }
                    }
                }
            }
        );

         graficosAnuais.push(grafico);
    });
}

function renderizarGraficoGeralAnual() {
    // Limpa gráficos anteriores
    graficosAnuais.forEach(grafico => grafico.destroy());
    graficosAnuais = [];

    resultadoAnual.innerHTML = `
        <div class="card-relatorio">
            <h3>Presenças gerais por mês</h3>
            <div style="position: relative; width: 100%; height: 350px;">
                <canvas id="graficoGeralAnual"></canvas>
            </div>
        </div>
    `;

    const grafico = new Chart(
        document.getElementById("graficoGeralAnual"),
        {
            type: "bar",
            data: {
                labels: resumoAnual.map(item => item.mes),
                datasets: [{
                    label: "Quantidade de presenças",
                    data: resumoAnual.map(item => item.presencas),
                    backgroundColor: "#984D4D",
                    borderColor: "#783C3C",
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        title: {
                            display: true,
                            text: "Quantidade de presenças"
                        }
                    },
                    x: {
                        title: {
                            display: true,
                            text: "Meses"
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        }
    );

    graficosAnuais.push(grafico);
}
function montarTabela(registros) {
    if (registros.length === 0) {
        return "<p>Nenhuma presença encontrada para os filtros selecionados.</p>";
    }

    let html = `
        <table class="tabela-relatorio">
            <thead>
                <tr>
                    <th>Aluno</th>
                    <th>Turma</th>
                    <th>Data da aula</th>
                    <th>Horário do registro</th>
                </tr>
            </thead>
            <tbody>
    `;

    registros.forEach(registro => {
        const aluno = registro.alunos?.nome || "Aluno não identificado";
        const turma = registro.turmas?.nome || "Turma não identificada";
        const dataAula = registro.chamadas?.data_aula || "";
        const horario = registro.registrada_em
            ? new Date(registro.registrada_em).toLocaleTimeString("pt-BR")
            : "-";

        html += `
            <tr>
                <td>${escaparHTML(aluno)}</td>
                <td>${escaparHTML(turma)}</td>
                <td>${formatarData(dataAula)}</td>
                <td>${horario}</td>
            </tr>
        `;
    });

    html += "</tbody></table>";

    html += `<p><strong>Total de presenças: ${registros.length}</strong></p>`;

    return html;
}

// Protege os textos exibidos na tabela
function escaparHTML(texto) {
    return String(texto).replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caractere]);
}

// Frequência individual
document.getElementById("btnConsultarIndividual").addEventListener("click", async () => {
    const alunoId = filtroAluno.value;
    const dataInicial = document.getElementById("dataInicialIndividual").value;
    const dataFinal = document.getElementById("dataFinalIndividual").value;

    if (!alunoId) {
        alert("Selecione um aluno.");
        return;
    }

    if (dataInicial && dataFinal && dataInicial > dataFinal) {
        alert("A data inicial não pode ser posterior à data final.");
        return;
    }

    try {
        const registros = await buscarPresencas();

        dadosIndividual = filtrarPeriodo(registros, dataInicial, dataFinal)
            .filter(registro => registro.aluno_id === alunoId);

        resultadoIndividual.innerHTML = montarTabela(dadosIndividual);
        btnExcelIndividual.disabled = dadosIndividual.length === 0;

    } catch (error) {
        alert("Erro ao consultar a frequência individual.");
    }
});

// Frequência por turma
document.getElementById("btnConsultarTurma").addEventListener("click", async () => {
    const turmaId = filtroTurma.value;
    const dataInicial = document.getElementById("dataInicialTurma").value;
    const dataFinal = document.getElementById("dataFinalTurma").value;

    if (!turmaId) {
        alert("Selecione uma turma.");
        return;
    }

    if (dataInicial && dataFinal && dataInicial > dataFinal) {
        alert("A data inicial não pode ser posterior à data final.");
        return;
    }

    try {
        const registros = await buscarPresencas();

        dadosTurma = filtrarPeriodo(registros, dataInicial, dataFinal)
            .filter(registro => registro.turma_id === turmaId);

        resultadoTurma.innerHTML = montarTabela(dadosTurma);
        btnExcelTurma.disabled = dadosTurma.length === 0;

    } catch (error) {
        alert("Erro ao consultar a frequência da turma.");
    }
});

// Relatório mensal

document.getElementById("btnConsultarMensal").addEventListener("click", async () => {
    const mesSelecionado = filtroMes.value;

    if (!mesSelecionado) {
        alert("Selecione o mês do relatório.");
        return;
    }

    try {
        const registros = await buscarPresencas();

        dadosMensal = registros.filter(registro => {
            const data = registro.chamadas?.data_aula;
            return data && data.startsWith(mesSelecionado);
        });

        await calcularResumoMensal(mesSelecionado);

        resultadoMensal.innerHTML = `
            <div class="indicadores-mensais">
                <div class="indicador">
                    <span>Alunos ativos</span>
                    <strong>${resumoMensal.totalAlunos}</strong>
                </div>

                <div class="indicador">
                    <span>Aulas no mês</span>
                    <strong>${resumoMensal.totalAulas}</strong>
                </div>

                <div class="indicador">
                    <span>Total de presenças</span>
                    <strong>${resumoMensal.totalPresencas}</strong>
                </div>

                <div class="indicador">
                    <span>Frequência geral</span>
                    <strong>${resumoMensal.percentualGeral}%</strong>
                </div>
            </div>

            <h4>Frequência por turma</h4>

            <table class="tabela-relatorio">
                <thead>
                    <tr>
                        <th>Turma</th>
                        <th>Alunos ativos</th>
                        <th>Presenças</th>
                        <th>Frequência</th>
                    </tr>
                </thead>
                <tbody>
                    ${resumoMensal.frequenciaTurmas.map(item => `
                        <tr>
                            <td>${escaparHTML(item.turma)}</td>
                            <td>${item.alunos}</td>
                            <td>${item.presencas}</td>
                            <td>${item.percentual}%</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>

            <h4>Frequência por domingo</h4>

            <table class="tabela-relatorio">
                <thead>
                    <tr>
                        <th>Data da aula</th>
                        <th>Total de presenças</th>
                    </tr>
                </thead>
                <tbody>
                    ${resumoMensal.frequenciaDomingos.map(item => `
                        <tr>
                            <td>${item.data}</td>
                            <td>${item.presencas}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>

            <h4>Registros detalhados</h4>
            ${montarTabela(dadosMensal)}
        `;

        btnExcelMensal.disabled = dadosMensal.length === 0;

    } catch (error) {
        console.error(error);
        alert("Erro ao gerar o relatório mensal.");
    }
});


// Exporta os registros para Excel


function exportarExcel(registros, nomeArquivo) {
    if (!registros.length) {
        alert("Não existem dados para exportar.");
        return;
    }

    const livro = XLSX.utils.book_new();

    // Dados detalhados
    const dados = registros.map(registro => ({
        "Aluno": registro.alunos?.nome || "Não identificado",
        "Turma": registro.turmas?.nome || "Não identificada",
        "Data da aula": formatarData(registro.chamadas?.data_aula),
        "Data e horário do registro": registro.registrada_em
            ? new Date(registro.registrada_em).toLocaleString("pt-BR")
            : "-"
    }));

    const planilhaDetalhada = XLSX.utils.json_to_sheet(dados);

    planilhaDetalhada["!cols"] = [
        { wch: 35 },
        { wch: 25 },
        { wch: 18 },
        { wch: 30 }
    ];

    planilhaDetalhada["!autofilter"] = {
        ref: `A1:D${dados.length + 1}`
    };

    // Formatação do cabeçalho detalhado
    for (let coluna = 0; coluna < 4; coluna++) {
        const endereco = XLSX.utils.encode_cell({
            r: 0,
            c: coluna
        });

        planilhaDetalhada[endereco].s = {
            fill: {
                fgColor: { rgb: "984D4D" }
            },
            font: {
                bold: true,
                color: { rgb: "FFFFFF" },
                sz: 11
            },
            alignment: {
                horizontal: "center",
                vertical: "center"
            },
            border: {
                bottom: {
                    style: "medium",
                    color: { rgb: "783C3C" }
                }
            }
        };
    }

    // Formatação dos dados detalhados
    for (let linha = 1; linha <= dados.length; linha++) {
        for (let coluna = 0; coluna < 4; coluna++) {
            const endereco = XLSX.utils.encode_cell({
                r: linha,
                c: coluna
            });

            if (planilhaDetalhada[endereco]) {
                planilhaDetalhada[endereco].s = {
                    font: {
                        color: { rgb: "333333" },
                        sz: 10
                    },
                    alignment: {
                        vertical: "center"
                    },
                    border: {
                        bottom: {
                            style: "thin",
                            color: { rgb: "E8E0DC" }
                        }
                    }
                };
            }
        }
    }

    XLSX.utils.book_append_sheet(
        livro,
        planilhaDetalhada,
        "Frequência detalhada"
    );

    // Cria a segunda aba somente para o relatório mensal
    if (nomeArquivo === "relatorio_mensal" && resumoMensal.totalAlunos !== undefined) {

        const resumo = [
            ["ESCOLA DOMINICAL"],
            ["Igreja Metodista em São Roque"],
            ["RELATÓRIO MENSAL DE FREQUÊNCIA"],
            ["Mês", resumoMensal.mes],
            [],
            ["INDICADORES GERAIS"],
            ["Alunos ativos", resumoMensal.totalAlunos],
            ["Aulas no mês", resumoMensal.totalAulas],
            ["Total de presenças", resumoMensal.totalPresencas],
            ["Frequência geral", resumoMensal.percentualGeral + "%"],
            [],
            ["FREQUÊNCIA POR TURMA"],
            ["Turma", "Alunos ativos", "Presenças", "Frequência"]
        ];

        resumoMensal.frequenciaTurmas.forEach(item => {
            resumo.push([
                item.turma,
                item.alunos,
                item.presencas,
                item.percentual + "%"
            ]);
        });

        resumo.push([]);
        resumo.push(["FREQUÊNCIA POR DOMINGO"]);
        resumo.push(["Data da aula", "Total de presenças"]);

        resumoMensal.frequenciaDomingos.forEach(item => {
            resumo.push([
                item.data,
                item.presencas
            ]);

resumo.push([]);
resumo.push(["VISUALIZAÇÃO DE FREQUÊNCIA POR TURMA"]);
resumo.push(["Turma", "Frequência", "Visualização"]);

resumoMensal.frequenciaTurmas.forEach(item => {
    const percentual = Number(item.percentual);

    resumo.push([
        item.turma,
        percentual + "%",
        "█".repeat(Math.round(percentual / 5))
    ]);
});

resumo.push([]);
resumo.push(["VISUALIZAÇÃO DE PRESENÇAS POR DOMINGO"]);
resumo.push(["Data", "Presenças", "Visualização"]);

const maiorPresenca = Math.max(
    1,
    ...resumoMensal.frequenciaDomingos.map(item => item.presencas)
);

resumoMensal.frequenciaDomingos.forEach(item => {
    resumo.push([
        item.data,
        item.presencas,
        "█".repeat(Math.round(item.presencas / maiorPresenca * 20))
    ]);
});

        });

        const planilhaResumo = XLSX.utils.aoa_to_sheet(resumo);

// Centraliza números e percentuais no resumo
Object.keys(planilhaResumo).forEach(endereco => {
    if (!/^[A-Z]+\d+$/.test(endereco)) return;

    const celula = planilhaResumo[endereco];

    if (typeof celula.v === "number" ||
        (typeof celula.v === "string" && celula.v.endsWith("%"))) {

        celula.s = {
            ...(celula.s || {}),
            alignment: {
                horizontal: "center",
                vertical: "center"
            }
        };
    }
});

// Formata as barras visuais em terracota
Object.keys(planilhaResumo).forEach(endereco => {
    if (!/^[A-Z]+\d+$/.test(endereco)) return;

    const celula = planilhaResumo[endereco];

    if (
        typeof celula.v === "string" &&
        celula.v.includes("█")
    ) {
        celula.s = {
            font: {
                bold: true,
                color: { rgb: "984D4D" },
                sz: 14
            },
            alignment: {
                horizontal: "left",
                vertical: "center"
            }
        };
    }
});

        // Largura das colunas
       planilhaResumo["!cols"] = [
    { wch: 35 },
    { wch: 22 },
    { wch: 25 },
    { wch: 22 }
];

// Ajusta a altura das linhas
planilhaResumo["!rows"] = [];

for (let linha = 0; linha < resumo.length; linha++) {
    planilhaResumo["!rows"][linha] = {
        hpt: linha < 3 ? 25 : 21
    };
}

// Congela as primeiras linhas do resumo
planilhaResumo["!freeze"] = {
    xSplit: 0,
    ySplit: 4,
    topLeftCell: "A5",
    activePane: "bottomLeft",
    state: "frozen"
};



        // Mescla títulos
        planilhaResumo["!merges"] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
            { s: { r: 1, c: 0 }, e: { r: 1, c: 3 } },
            { s: { r: 2, c: 0 }, e: { r: 2, c: 3 } },
            { s: { r: 5, c: 0 }, e: { r: 5, c: 3 } },
            { s: { r: 11, c: 0 }, e: { r: 11, c: 3 } }
        ];

const linhaVisualTurma =
    17 + resumoMensal.frequenciaTurmas.length +
    resumoMensal.frequenciaDomingos.length;

const linhaVisualDomingos =
    linhaVisualTurma + 3 +
    resumoMensal.frequenciaTurmas.length;

planilhaResumo["!merges"].push(
    {
        s: { r: linhaVisualTurma, c: 0 },
        e: { r: linhaVisualTurma, c: 3 }
    },
    {
        s: { r: linhaVisualDomingos, c: 0 },
        e: { r: linhaVisualDomingos, c: 3 }
    }
);


        function estilizarCelula(endereco, estilo) {
            
            if (planilhaResumo[endereco]) {
                planilhaResumo[endereco].s = estilo;
            }
        }

// Destaca os títulos das visualizações
for (let linha = 0; linha < resumo.length; linha++) {
    const titulo = resumo[linha]?.[0];

    if (
        typeof titulo === "string" &&
        titulo.startsWith("VISUALIZAÇÃO")
    ) {
        for (let coluna = 0; coluna < 4; coluna++) {
            estilizarCelula(
                XLSX.utils.encode_cell({
                    r: linha,
                    c: coluna
                }),
                {
                    fill: {
                        fgColor: { rgb: "984D4D" }
                    },
                    font: {
                        bold: true,
                        color: { rgb: "FFFFFF" },
                        sz: 11
                    },
                    alignment: {
                        vertical: "center"
                    }
                }
            );
        }
    }
}

        const estiloTitulo = {
            fill: { fgColor: { rgb: "984D4D" } },
            font: {
                bold: true,
                color: { rgb: "FFFFFF" },
                sz: 16
            },
            alignment: {
                horizontal: "center",
                vertical: "center"
            }
        };

        const estiloSubtitulo = {
            font: {
                bold: true,
                color: { rgb: "984D4D" },
                sz: 12
            },
            alignment: {
                horizontal: "center"
            }
        };

        const estiloSecao = {
            fill: { fgColor: { rgb: "984D4D" } },
            font: {
                bold: true,
                color: { rgb: "FFFFFF" },
                sz: 11
            }
        };

        const estiloCabecalho = {
            fill: { fgColor: { rgb: "EADADA" } },
            font: {
                bold: true,
                color: { rgb: "783C3C" }
            },
            border: {
                bottom: {
                    style: "thin",
                    color: { rgb: "984D4D" }
                }
            }
        };

        estilizarCelula("A1", estiloTitulo);
        estilizarCelula("A2", estiloSubtitulo);
        estilizarCelula("A3", estiloSubtitulo);
        estilizarCelula("A6", estiloSecao);
        estilizarCelula("A12", estiloSecao);

        for (let coluna = 0; coluna < 4; coluna++) {
            estilizarCelula(
                XLSX.utils.encode_cell({ r: 12, c: coluna }),
                estiloCabecalho
            );
        }

        // Destaca os indicadores
        for (let linha = 6; linha <= 9; linha++) {
            estilizarCelula(`A${linha + 1}`, {
                fill: { fgColor: { rgb: "F7F1ED" } },
                font: {
                    bold: true,
                    color: { rgb: "783C3C" }
                }
            });

            estilizarCelula(`B${linha + 1}`, {
                fill: { fgColor: { rgb: "F7F1ED" } },
                font: {
                    bold: true,
                    color: { rgb: "984D4D" },
                    sz: 12
                },
                alignment: {
                    horizontal: "center"
                }
            });
        }

        // Localiza a seção dos domingos
        const linhaDomingos = 13 + resumoMensal.frequenciaTurmas.length + 1;

        estilizarCelula(
            XLSX.utils.encode_cell({ r: linhaDomingos, c: 0 }),
            estiloSecao
        );

        estilizarCelula(
            XLSX.utils.encode_cell({ r: linhaDomingos + 1, c: 0 }),
            estiloCabecalho
        );

        estilizarCelula(
            XLSX.utils.encode_cell({ r: linhaDomingos + 1, c: 1 }),
            estiloCabecalho
        );

        XLSX.utils.book_append_sheet(
            livro,
            planilhaResumo,
            "Resumo mensal"
        );
    }

    XLSX.writeFile(livro, nomeArquivo + ".xlsx");
}
   
async function exportarExcelAnual() {
    if (!resumoAnual.length) {
        alert("Gere o relatório anual antes de exportar.");
        return;
    }

    try {
        const workbook = new ExcelJS.Workbook();

        workbook.creator = "Escola Dominical";
        workbook.subject = "Relatório anual de presenças";

        const corTitulo = "984D4D";
        const corFundo = "F5EEEE";

        function formatarCabecalho(worksheet, linha) {
            worksheet.getRow(linha).eachCell(cell => {
                cell.font = {
                    bold: true,
                    color: { argb: "FFFFFFFF" }
                };
                cell.fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: corTitulo }
                };
                cell.alignment = { horizontal: "center" };
            });
        }

        function adicionarGrafico(worksheet, canvasId) {
            const canvas = document.getElementById(canvasId);

            if (!canvas) return;

            const imagem = workbook.addImage({
                base64: canvas.toDataURL("image/png").split(",")[1],
                extension: "png"
            });

            worksheet.addImage(imagem, {
                tl: { col: 3, row: 1 },
                ext: { width: 650, height: 350 }
            });
        }

        // ABA 1: RESUMO GERAL
        const geral = workbook.addWorksheet("Resumo geral");

        geral.addRow(["ESCOLA DOMINICAL"]);
        geral.addRow(["Igreja Metodista em São Roque"]);
        geral.addRow(["RELATÓRIO ANUAL DE PRESENÇAS"]);
        geral.addRow(["Ano", filtroAno.value]);
        geral.addRow([]);
        geral.addRow(["Mês", "Total de presenças"]);

        resumoAnual.forEach(item => {
            geral.addRow([item.mes, item.presencas]);
        });

        formatarCabecalho(geral, 6);

        geral.columns = [
            { width: 25 },
            { width: 25 }
        ];

        adicionarGrafico(geral, "graficoGeralAnual");

        // ABAS INDIVIDUAIS DAS TURMAS
        turmas.forEach((turma, indice) => {
            const nomeAba = turma.nome.substring(0, 31);
            const worksheet = workbook.addWorksheet(nomeAba);

            const dados = calcularPresencasPorTurma(turma.id);

            worksheet.addRow(["RELATÓRIO ANUAL POR TURMA"]);
            worksheet.addRow(["Turma", turma.nome]);
            worksheet.addRow(["Ano", filtroAno.value]);
            worksheet.addRow([]);
            worksheet.addRow(["Mês", "Total de presenças"]);

            dados.forEach(item => {
                worksheet.addRow([item.mes, item.presencas]);
            });

            formatarCabecalho(worksheet, 5);

            worksheet.columns = [
                { width: 25 },
                { width: 25 }
            ];

            adicionarGrafico(
                worksheet,
                `graficoTurmaAnual${indice}`
            );
        });

        // ABA DE PRESENÇAS DETALHADAS
        const detalhadas = workbook.addWorksheet(
            "Presenças detalhadas"
        );

        detalhadas.addRow([
            "Aluno",
            "Turma",
            "Data da aula",
            "Data e horário do registro"
        ]);

        dadosAnuais.forEach(registro => {
            detalhadas.addRow([
                registro.alunos?.nome || "Não identificado",
                registro.turmas?.nome || "Não identificada",
                formatarData(registro.chamadas?.data_aula),
                registro.registrada_em
                    ? new Date(registro.registrada_em).toLocaleString("pt-BR")
                    : "-"
            ]);
        });

        formatarCabecalho(detalhadas, 1);

        detalhadas.columns = [
            { width: 35 },
            { width: 28 },
            { width: 20 },
            { width: 30 }
        ];

        // GERAR ARQUIVO
        const buffer = await workbook.xlsx.writeBuffer();

        const blob = new Blob([buffer], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `relatorio_anual_${filtroAno.value}.xlsx`;

        link.click();

        URL.revokeObjectURL(url);

    } catch (erro) {
        console.error("Erro ao exportar relatório anual:", erro);
        alert("Não foi possível exportar o relatório anual. Verifique o Console.");
    }
}


   
btnExcelIndividual.addEventListener("click", () => {
    exportarExcel(dadosIndividual, "frequencia_individual");
});

btnExcelTurma.addEventListener("click", () => {
    exportarExcel(dadosTurma, "frequencia_por_turma");
});

btnExcelMensal.addEventListener("click", () => {
    exportarExcel(dadosMensal, "relatorio_mensal");
});
btnExcelAnual.addEventListener("click", () => {
    exportarExcelAnual();
});
btnConsultarAnual.addEventListener("click", async () => {
    try {
        btnConsultarAnual.disabled = true;
        btnConsultarAnual.textContent = "Gerando relatório...";

        await calcularResumoAnual();

        renderizarGraficoGeralAnual();
renderizarGraficosTurmasAnuais();
        btnExcelAnual.disabled = false;

    } catch (erro) {
        console.error("Erro ao gerar relatório anual:", erro);
        alert("Não foi possível gerar o relatório anual. Verifique os dados e tente novamente.");
    } finally {
        btnConsultarAnual.disabled = false;
        btnConsultarAnual.textContent = "Gerar relatório anual";
    }
});

// Inicialização
async function iniciarRelatorios() {
    const autorizado = await verificarAdministrador();

    if (!autorizado) return;

    await carregarFiltros();
}

iniciarRelatorios();
