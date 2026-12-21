package com.example.easytrack

import android.os.Handler
import android.os.Looper
import kotlin.random.Random

/** Acontecimento de um jogo (corresponde à tabela evento_jogo). */
class Evento(val tipo: String, val jogador: Jogador, val minuto: Int)

/** Valores atuais de um jogador. */
class JogadorAoVivo(val jogador: Jogador, var emCampo: Boolean) {
    var fc = Random.nextInt(100, 140)
    var spo2 = Random.nextInt(96, 99)
    var velocidade = 0f
    var bateria = Random.nextInt(40, 95)

    // Estatísticas da sessão pessoal
    val historico = ArrayList<Int>()
    var fcMaxSessao = 0
    var minutoFcMax = 0
    var velMax = 0f
    private var soma = 0L
    private var amostras = 0

    fun registar(segundos: Int) {
        historico.add(fc)
        if (historico.size > 60) historico.removeAt(0)
        soma += fc
        amostras++
        if (fc > fcMaxSessao) {
            fcMaxSessao = fc
            minutoFcMax = segundos / 60
        }
        if (velocidade > velMax) velMax = velocidade
    }

    fun fcMedia(): Int = if (amostras == 0) fc else (soma / amostras).toInt()
}

/**
 * Gera dados falsos uma vez por segundo.
 *
 * Quando existir a ligação à pulseira (BLE) ou à consola, é aqui que os
 * valores reais entram: basta atualizar fc, spo2, velocidade e bateria de
 * cada JogadorAoVivo em vez de os inventar.
 */
object Simulador {

    var userRole: String = "treinador" // "treinador", "admin", "jogador"

    val jogadores: List<JogadorAoVivo> = Dados.jogadores.mapIndexed { i, j ->
        JogadorAoVivo(j, i in setOf(0, 1, 2, 5, 6))
    }

    /** O utilizador do modo pessoal (Matheus Pirani, nº 10). */
    val eu: JogadorAoVivo = jogadores.first { it.jogador.numero == 10 }

    val eventos = mutableListOf<Evento>()
    val ouvintes = mutableListOf<() -> Unit>()

    var pessoalAtivo = true
    var jogoAtivo = false
    var segundosPessoal = 0
    var segundosJogo = 0

    private var contador = 0
    private var aCorrer = false
    private val handler = Handler(Looper.getMainLooper())
    private val tick = object : Runnable {
        override fun run() {
            passo()
            handler.postDelayed(this, 1000)
        }
    }

    init {
        // Já começa com alguns pontos no gráfico
        repeat(30) {
            simular()
            segundosPessoal++
            eu.registar(segundosPessoal)
        }
    }

    fun iniciar() {
        if (!aCorrer) {
            aCorrer = true
            handler.postDelayed(tick, 1000)
        }
    }

    fun parar() {
        aCorrer = false
        handler.removeCallbacks(tick)
    }

    private fun passo() {
        simular()
        contador++
        if ((contador % 120) == 0) {
            jogadores.forEach { if (it.bateria > 1) it.bateria-- }
        }
        if (pessoalAtivo) {
            segundosPessoal++
            eu.registar(segundosPessoal)
        }
        if (jogoAtivo) segundosJogo++
        ouvintes.toList().forEach { it() }
    }

    private fun simular() {
        for (l in jogadores) {
            val alvoFc = when {
                l === eu -> 158
                l.emCampo -> 168
                else -> 105
            }
            val deriva = (alvoFc - l.fc) / 8
            l.fc = (l.fc + deriva + Random.nextInt(-4, 5)).coerceIn(55, l.jogador.fcMax)
            l.spo2 = (l.spo2 + Random.nextInt(-1, 2)).coerceIn(94, 99)
            val alvoVel = if (l.emCampo || (l === eu)) 11f else 0f
            l.velocidade = (l.velocidade + (alvoVel - l.velocidade) * 0.3f +
                    Random.nextFloat() * 3f - 1.5f).coerceIn(0f, 22f)
        }
    }

    fun minutoJogo(): Int = segundosJogo / 60 + 1

    fun registarEvento(tipo: String, l: JogadorAoVivo) {
        eventos.add(Evento(tipo, l.jogador, minutoJogo()))
    }

    fun golos(): Int = eventos.count { it.tipo == "Golo" }

    fun formatar(segundos: Int): String =
        "%02d:%02d".format(segundos / 60, segundos % 60)
}
