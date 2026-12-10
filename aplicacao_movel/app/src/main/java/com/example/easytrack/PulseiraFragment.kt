package com.example.easytrack

import android.content.res.ColorStateList
import android.os.Bundle
import android.view.View
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.widget.TextViewCompat
import androidx.fragment.app.Fragment

/** Estado da pulseira. A ligação BLE real ainda não está feita. */
class PulseiraFragment : Fragment(R.layout.fragment_pulseira) {

    private val ouvinte: () -> Unit = { atualizar() }
    private lateinit var tvEstado: TextView
    private lateinit var tvBateria: TextView
    private lateinit var pbBateria: ProgressBar

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        tvEstado = view.findViewById(R.id.tvEstado)
        tvBateria = view.findViewById(R.id.tvBateria)
        pbBateria = view.findViewById(R.id.pbBateria)

        tvEstado.text = "Ligada (simulada)"
        TextViewCompat.setCompoundDrawableTintList(
            tvEstado,
            ColorStateList.valueOf(ContextCompat.getColor(requireContext(), R.color.verde)),
        )

        view.findViewById<View>(R.id.btnProcurar).setOnClickListener {
            // TODO: procurar dispositivos BLE e ligar à pulseira.
            Toast.makeText(requireContext(), "Ligação Bluetooth em breve", Toast.LENGTH_SHORT).show()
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
        val b = Simulador.eu.bateria
        tvBateria.text = "Bateria $b%"
        pbBateria.progress = b
    }
}
