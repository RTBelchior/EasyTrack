package com.example.easytrack

import android.os.Bundle
import android.view.View
import android.widget.TextView
import androidx.fragment.app.Fragment
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder

/** Modo jogo: todos os jogadores ao mesmo tempo, com substituições e eventos. */
class JogoFragment : Fragment(R.layout.fragment_jogo) {

    private val ouvinte: () -> Unit = { atualizar() }

    private lateinit var tvRelogio: TextView
    private lateinit var btnJogo: MaterialButton
    private lateinit var tvGolos: TextView
    private lateinit var tvEmCampo: TextView
    private lateinit var adapter: JogadorAdapter

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        tvRelogio = view.findViewById(R.id.tvRelogio)
        btnJogo = view.findViewById(R.id.btnJogo)
        tvGolos = view.findViewById(R.id.tvGolos)
        tvEmCampo = view.findViewById(R.id.tvEmCampo)

        adapter = JogadorAdapter(Simulador.jogadores) { mostrarAcoes(it) }
        val rv = view.findViewById<RecyclerView>(R.id.rvJogadores)
        rv.layoutManager = LinearLayoutManager(requireContext())
        rv.adapter = adapter

        btnJogo.setOnClickListener {
            Simulador.jogoAtivo = !Simulador.jogoAtivo
            atualizar()
        }
        view.findViewById<View>(R.id.btnEventos).setOnClickListener { mostrarEventos() }
    }

    override fun onStart() {
        super.onStart()
        Simulador.ouvintes.add(ouvinte)
        atualizar()
    }

    override fun onStop() {
        Simulador.ouvintes.remove(ouvinte)
        super.onStop()
    }

    private fun atualizar() {
        val tempo = Simulador.formatar(Simulador.segundosJogo)
        tvRelogio.text = "${if (Simulador.jogoAtivo) "Ao vivo" else "Parado"} · $tempo"
        btnJogo.text = when {
            Simulador.jogoAtivo -> "Pausar"
            Simulador.segundosJogo == 0 -> "Iniciar"
            else -> "Retomar"
        }
        tvGolos.text = Simulador.golos().toString()
        val emCampo = Simulador.jogadores.count { it.emCampo }
        tvEmCampo.text = "$emCampo/${Simulador.jogadores.size}"
        adapter.notifyItemRangeChanged(0, adapter.itemCount)
    }

    private fun mostrarAcoes(l: JogadorAoVivo) {
        val acoes = arrayOf(
            "Golo",
            "Assistência",
            "Cartão amarelo",
            "Cartão vermelho",
            if (l.emCampo) "Sai do campo" else "Entra em campo",
        )
        MaterialAlertDialogBuilder(requireContext())
            .setTitle("${l.jogador.numero} · ${l.jogador.nome}")
            .setItems(acoes) { _, i ->
                if (i == 4) {
                    l.emCampo = !l.emCampo
                    Simulador.registarEvento(if (l.emCampo) "Entrou" else "Saiu", l)
                } else {
                    Simulador.registarEvento(acoes[i], l)
                }
                atualizar()
            }
            .show()
    }

    private fun mostrarEventos() {
        val texto = if (Simulador.eventos.isEmpty()) {
            "Ainda não há eventos."
        } else {
            Simulador.eventos.asReversed().joinToString("\n") {
                "${it.minuto}' · ${it.tipo} · ${it.jogador.nome}"
            }
        }
        MaterialAlertDialogBuilder(requireContext())
            .setTitle("Eventos do jogo")
            .setMessage(texto)
            .setPositiveButton("Fechar", null)
            .show()
    }
}
