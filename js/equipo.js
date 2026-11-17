"use strict";

class Ciclista {

    dorsal;
    nacionalidad;
    nacionalidad_codigo;
    nombre;
    apellidos;
    fecha_nacimiento;

    constructor(dorsal, nacionalidad, nacionalidad_codigo, nombre, apellidos, fecha_nacimiento) {
        this.dorsal = dorsal;
        this.nacionalidad = nacionalidad;
        this.nacionalidad_codigo = nacionalidad_codigo;
        this.nombre = nombre;
        this.apellidos = apellidos;
        this.fecha_nacimiento = fecha_nacimiento;
    }

    getNombreCompleto() {
        return this.nombre + " – " + this.apellidos;
    }

    getDorsal() {
        return this.dorsal;
    }

    getInformacionAdicional() {
        return this.fecha_nacimiento + ", " + this.nacionalidad;
    }
}

class Equipo {

    nombre;
    codigoUCI;
    pais;
    director;
    categoria;
    paginaWeb;
    urlDatos;
    alineacion;

    constructor(nombre, codigoUCI, pais) {
        this.nombre = nombre;
        this.codigoUCI = codigoUCI;
        this.pais = pais;
        this.director = "";
        this.categoria = "";
        this.paginaWeb = "";
        this.urlDatos = "js/recursos/lavuelta.json";
        this.alineacion = [];
    }

    rellenarAtributos(director, categoria, paginaWeb) {
        this.director = director;
        this.categoria = categoria;
        this.paginaWeb = paginaWeb;
    }

    datosBasicos() {
        return this.nombre + " (" + this.codigoUCI + ")";
    }

    getPais() {
        return this.pais;
    }

    getInformacionSecundaria() {
        return "<ul>" +
            "<li>Director: " + this.director + "</li>" +
            "<li>Categoría: " + this.categoria + "</li>" +
            "</ul>";
    }

    getPaginaWeb() {
        const parrafo = document.createElement("p");
        parrafo.textContent = "Ficha oficial del equipo: ";
        const enlace = document.createElement("a");
        enlace.href = this.paginaWeb;
        enlace.textContent = this.paginaWeb;
        parrafo.appendChild(enlace);
        document.querySelector("main > section").appendChild(parrafo);
    }

    getSeccionAlineacion() {
        const secciones = document.querySelectorAll("main > section");
        return Array.from(secciones).find(seccion =>
            seccion.querySelector("h3").textContent === "Alineación de corredores");
    }

    async leerEquipo() {
        try {
            const respuesta = await fetch(this.urlDatos);
            if (!respuesta.ok) throw new Error("No se ha podido leer " + this.urlDatos);
            const datos = await respuesta.json();
            const miEquipo = datos.equipos.find(equipo => equipo.codigo_uci === this.codigoUCI);
            if (!miEquipo) throw new Error("Equipo " + this.codigoUCI + " no encontrado");
            this.alinearCiclistas(miEquipo.corredores);
        } catch (error) {
            const mensaje = document.createElement("p");
            mensaje.textContent = "Error al obtener la alineación: " + error.message;
            this.getSeccionAlineacion().appendChild(mensaje);
        }
    }

    alinearCiclistas(corredores) {
        corredores.forEach(corredor => {
            this.alineacion.push(new Ciclista(corredor.dorsal, corredor.nacionalidad,
                corredor.nacionalidad_codigo, corredor.nombre, corredor.apellidos,
                corredor.fecha_nacimiento));
        });
    }

    mostrarAlineacion() {
        const seccion = this.getSeccionAlineacion();

        this.alineacion.sort((a, b) => a.getDorsal() - b.getDorsal());

        this.alineacion.forEach(ciclista => {
            const tarjeta = document.createElement("article");

            const nombre = document.createElement("h4");
            nombre.textContent = ciclista.getNombreCompleto();
            tarjeta.appendChild(nombre);

            const icono = document.createElement("img");
            icono.src = "multimedia/ciclista.png";
            icono.alt = "Icono de ciclista genérico";
            icono.width = 128;
            icono.height = 128;
            tarjeta.appendChild(icono);

            const dorsal = document.createElement("p");
            dorsal.textContent = "Dorsal: " + ciclista.getDorsal();
            tarjeta.appendChild(dorsal);

            const informacion = document.createElement("p");
            informacion.textContent = ciclista.getInformacionAdicional();
            tarjeta.appendChild(informacion);

            seccion.appendChild(tarjeta);
        });
    }
}

const jayco = new Equipo("Team Jayco AlUla", "JAY", "Australia");
jayco.rellenarAtributos("Rafael Valls Ferri", "UCI WorldTeam",
    "https://www.lavuelta.es/es/equipo/JAY/team-jayco-alula");

const seccion = document.createElement("section");

const titulo = document.createElement("h3");
titulo.textContent = jayco.datosBasicos() + " – " + jayco.getPais();
seccion.appendChild(titulo);

seccion.insertAdjacentHTML("beforeend", jayco.getInformacionSecundaria());

document.querySelector("main > h2").insertAdjacentElement("afterend", seccion);

jayco.getPaginaWeb();

jayco.leerEquipo().then(() => jayco.mostrarAlineacion());
