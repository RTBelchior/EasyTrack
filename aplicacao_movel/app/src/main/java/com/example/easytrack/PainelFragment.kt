package com.example.easytrack

import android.content.res.ColorStateList
import android.os.Bundle
import android.view.View
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.core.widget.TextViewCompat
import androidx.fragment.app.Fragment
import com.google.android.material.button.MaterialButton

/** Modo pessoal: os dados de uma só pessoa em tempo real. */
class PainelFragment : Fragment(R.layout.fragment_painel) {

    private val ouvinte: () -> Unit = { atualizar() }

    private lateinit var tvAoVivo: TextView
    private lateinit var btnPausar: MaterialButton
    private lateinit var tvFc: TextView
    private lateinit var tvZona: TextView
    private lateinit var tvPercentagem: TextView
    private lateinit var tvFcMedia: TextView
    private lateinit var tvFcMax: TextView
    private lateinit var tvFcMaxInfo: TextView
    private lateinit var tvSpo2: TextView
    private lateinit var tvSpo2Estado: TextView
    private lateinit var tvVelocidade: TextView
    private lateinit var tvVelMax: TextView
    private lateinit var tvTempo: TextView
    private lateinit var grafico: GraficoFcView

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        tvAoVivo = view.findViewById(R.id.tvAoVivo)
        btnPausar = view.findViewById(R.id.btnPausar)
        tvFc = view.findViewById(R.id.tvFc)
        tvZona = view.findViewById(R.id.tvZona)
        tvPercentagem = view.findViewById(R.id.tvPercentagem)
        tvFcMedia = view.findViewById(R.id.tvFcMedia)
        tvFcMax = view.findViewById(R.id.tvFcMax)
        tvFcMaxInfo = view.findViewById(R.id.tvFcMaxInfo)
        tvSpo2 = view.findViewById(R.id.tvSpo2)
        tvSpo2Estado = view.findViewById(R.id.tvSpo2Estado)
        tvVelocidade = view.findViewById(R.id.tvVelocidade)
        tvVelMax = view.findViewById(R.id.tvVelMax)
        tvTempo = view.findViewById(R.id.tvTempo)
        grafico = view.findViewById(R.id.grafico)

        val j = Simulador.eu.jogador
        view.findViewById<TextView>(R.id.tvNumero).text = j.numero.toString()
        view.findViewById<TextView>(R.id.tvNome).text = j.nome
        view.findViewById<TextView>(R.id.tvSubtitulo).text =
            "${j.posicao} · FC máxima ${j.fcMax} bpm · repouso ${j.fcRepouso} bpm · dados de exemplo"

        btnPausar.setOnClickListener {
            Simulador.pessoalAtivo = !Simulador.pessoalAtivo
            atualizar()
        }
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
        val eu = Simulador.eu
        val fcMax = eu.jogador.fcMax
        val zona = Zona.de(eu.fc, fcMax)
        val cor = ContextCompat.getColor(requireContext(), zona.cor)

        tvFc.text = eu.fc.toString()
        tvZona.text = "Zona ${zona.numero} · ${zona.nome}"
        TextViewCompat.setCompoundDrawableTintList(tvZona, ColorStateList.valueOf(cor))
        val pctAtual = if (fcMax > 0) (eu.fc * 100) / fcMax else 0
        tvPercentagem.text = "$pctAtual% da FC máx."

        tvFcMedia.text = eu.fcMedia().toString()
        tvFcMax.text = eu.fcMaxSessao.toString()
        val pctMax = if (fcMax > 0) (eu.fcMaxSessao * 100) / fcMax else 0
        tvFcMaxInfo.text = "$pctMax% da FC máx. · aos ${eu.minutoFcMax}'"

        tvSpo2.text = eu.spo2.toString()
        tvSpo2Estado.text = if (eu.spo2 >= 95) "Normal" else "Baixo"
        tvVelocidade.text = formatarDecimal(eu.velocidade)
        tvVelMax.text = "Máx. ${formatarDecimal(eu.velMax)} km/h"

        val tempo = Simulador.formatar(Simulador.segundosPessoal)
        tvAoVivo.text = "${if (Simulador.pessoalAtivo) "Ao vivo" else "Pausado"} · $tempo"
        btnPausar.text = if (Simulador.pessoalAtivo) "Pausar" else "Retomar"
        tvTempo.text = tempo

        grafico.definir(eu.historico, fcMax)
    }
}
