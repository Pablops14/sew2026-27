"use strict";

class Formulario {

    puntuacion;
    dureza;
    descripcion;
    usuario;

    constructor() {
        this.puntuacion = 0;
        const boton = document.querySelector("main form button[type=\"submit\"]");
        //bind() permite que this dentro de analizar sea el objeto Formulario
        //Si no se usase bind() this sería el botón pulsado
        boton.addEventListener("click", this.analizar.bind(this));

        //Al marcar o desmarcar cualquier hito se borra el aviso de "Marca al menos un hito"
        const hitos = document.querySelectorAll("main form input[name=\"hitos\"]");
        hitos.forEach(hito => hito.addEventListener("change", () => hitos[0].setCustomValidity("")));
    }

    analizar(event) {
        event.preventDefault();

        const form = event.target.closest("form");

        //Al menos un hito marcado: no se usa required porque obligaría a marcar esa casilla concreta
        const primerHito = form.querySelector("input[name=\"hitos\"]");
        if (form.querySelector("input[name=\"hitos\"]:checked")) primerHito.setCustomValidity("");
        else primerHito.setCustomValidity("Marca al menos un hito");

        //Si falta algún campo obligatorio el navegador muestra el aviso y no se califica
        if (!form.reportValidity()) return;

        this.puntuacion = 0;

        const numero = form.querySelector("input[name=\"numero-etapa\"]").value;
        if (Number(numero) === 4) this.puntuacion++;

        const fecha = form.querySelector("input[name=\"fecha-etapa\"]").value;
        if (fecha === "2026-08-25") this.puntuacion++;

        const salida = form.querySelector("select[name=\"ciudad-salida\"]").value;
        if (salida === "andorra-la-vella") this.puntuacion++;

        const llegada = form.querySelector("select[name=\"ciudad-llegada\"]").value;
        if (llegada === "andorra-la-vella") this.puntuacion++;

        const tipo = form.querySelector("input[name=\"tipo-etapa\"]:checked");
        if (tipo && tipo.value === "montana") this.puntuacion++;

        const hitos = Array.from(form.querySelectorAll("input[name=\"hitos\"]:checked"))
            .map(hito => hito.value).sort().join(",");
        if (hitos === "puerto-montana,sprint-bonificado,sprint-intermedio") this.puntuacion++;

        const longitud = form.querySelector("input[name=\"longitud-etapa\"]").value;
        if (Number(longitud) === 104.8) this.puntuacion++;

        const desnivel = form.querySelector("input[name=\"desnivel-etapa\"]").value;
        if (Number(desnivel) === 2890) this.puntuacion++;

        this.dureza = form.querySelector("input[name=\"dureza-etapa\"]").value;
        this.descripcion = form.querySelector("textarea[name=\"descripcion-etapa\"]").value;
        this.usuario = form.querySelector("input[name=\"nombre-participante\"]").value;

        this.calificar();
    }

    calificar() {
        const parrafo = document.createElement("p");
        parrafo.textContent = this.usuario + " has obtenido " + this.puntuacion +
            " puntos, la dureza que has asignado a la etapa es " + this.dureza +
            " y tu descripción " + this.descripcion;

        const anterior = document.querySelector("main form + p");
        if (anterior) anterior.remove();

        document.querySelector("main form").insertAdjacentElement("afterend", parrafo);
    }
}

const formulario = new Formulario();
