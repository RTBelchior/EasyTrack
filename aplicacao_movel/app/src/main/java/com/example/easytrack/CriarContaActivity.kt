package com.example.easytrack

import android.app.DatePickerDialog
import android.graphics.Color
import android.os.Bundle
import android.util.Patterns
import android.view.View
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.util.Calendar

/**
 * Ecrã de criar conta. Os campos correspondem à tabela utilizador:
 * nome, email, password, data_nascimento, sexo, altura_cm, peso_kg e fc_max.
 */
class CriarContaActivity : AppCompatActivity() {

    private var sexo: String? = null // "M", "F" ou "outro"

    private lateinit var etNome: EditText
    private lateinit var etEmail: EditText
    private lateinit var etPass: EditText
    private lateinit var etPass2: EditText
    private lateinit var etData: EditText
    private lateinit var etAltura: EditText
    private lateinit var etPeso: EditText
    private lateinit var etFcMax: EditText
    private lateinit var chips: Map<String, TextView>

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        setContentView(R.layout.activity_criar_conta)

        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.main)) { v, insets ->
            val barras = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime()
            )
            v.setPadding(barras.left, barras.top, barras.right, barras.bottom)
            insets
        }

        etNome = findViewById(R.id.etNome)
        etEmail = findViewById(R.id.etEmail)
        etPass = findViewById(R.id.etPass)
        etPass2 = findViewById(R.id.etPass2)
        etData = findViewById(R.id.etData)
        etAltura = findViewById(R.id.etAltura)
        etPeso = findViewById(R.id.etPeso)
        etFcMax = findViewById(R.id.etFcMax)

        chips = mapOf(
            "M" to findViewById<TextView>(R.id.chipM),
            "F" to findViewById<TextView>(R.id.chipF),
            "outro" to findViewById<TextView>(R.id.chipOutro),
        )
        chips.forEach { (valor, chip) -> chip.setOnClickListener { escolherSexo(valor) } }
        escolherSexo(savedInstanceState?.getString("sexo"))

        etData.setOnClickListener { escolherData() }
        findViewById<View>(R.id.btnVoltar).setOnClickListener { finish() }
        findViewById<View>(R.id.tvJaTenhoConta).setOnClickListener { finish() }
        findViewById<View>(R.id.btnCriar).setOnClickListener { criarConta() }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString("sexo", sexo)
    }

    private fun escolherSexo(valor: String?) {
        sexo = valor
        chips.forEach { (v, chip) ->
            val ativo = v == valor
            chip.setBackgroundResource(if (ativo) R.drawable.bg_chip_sel else R.drawable.bg_chip)
            chip.setTextColor(
                ContextCompat.getColor(this, if (ativo) R.color.fundo else R.color.texto)
            )
        }
    }

    private fun escolherData() {
        val hoje = Calendar.getInstance()
        val dialogo = DatePickerDialog(
            this,
            { _, ano, mes, dia -> etData.setText("%02d/%02d/%04d".format(dia, mes + 1, ano)) },
            hoje.get(Calendar.YEAR) - 25,
            hoje.get(Calendar.MONTH),
            hoje.get(Calendar.DAY_OF_MONTH)
        )
        dialogo.datePicker.maxDate = System.currentTimeMillis()
        dialogo.show()
    }

    private fun criarConta() {
        val nome = etNome.text.toString().trim()
        val email = etEmail.text.toString().trim()
        val pass = etPass.text.toString()

        if (nome.isEmpty()) return erro(etNome, "Escreve o teu nome")
        if (!Patterns.EMAIL_ADDRESS.matcher(email).matches()) return erro(etEmail, "Email inválido")
        if (pass.length < 6) return erro(etPass, "Mínimo 6 caracteres")
        if (pass != etPass2.text.toString()) return erro(etPass2, "As palavras-passe não coincidem")

        // A BD guarda a data como aaaa-mm-dd
        val partes = etData.text.toString().split("/")
        if (partes.size != 3) {
            Toast.makeText(this, "Escolhe a data de nascimento", Toast.LENGTH_SHORT).show()
            return
        }
        val dataBd = "${partes[2]}-${partes[1]}-${partes[0]}"

        val altura = etAltura.text.toString().toIntOrNull()
        if (etAltura.text.isNotEmpty() && (altura == null || altura !in 100..250)) {
            return erro(etAltura, "Entre 100 e 250")
        }
        val peso = etPeso.text.toString().replace(',', '.').toFloatOrNull()
        if (etPeso.text.isNotEmpty() && (peso == null || peso < 30f || peso > 250f)) {
            return erro(etPeso, "Entre 30 e 250")
        }
        val fcMax = etFcMax.text.toString().toIntOrNull()
        if (etFcMax.text.isNotEmpty() && (fcMax == null || fcMax !in 120..230)) {
            return erro(etFcMax, "Entre 120 e 230")
        }

        // TODO: enviar para a API (POST /utilizadores) com
        // nome, email, pass, dataBd, sexo, altura, peso e fcMax.
        // A palavra-passe segue por HTTPS e é o servidor que guarda o hash.
        Toast.makeText(this, "Conta criada! Já podes entrar.", Toast.LENGTH_LONG).show()
        finish()
    }

    private fun erro(campo: EditText, mensagem: String) {
        campo.error = mensagem
        campo.requestFocus()
    }
}
