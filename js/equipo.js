"use strict";

class Equipo {

    nombre;
    codigoUCI;
    pais;
    director;
    categoria;
    paginaWeb;

    alineacion

    constructor(nombre, codigoUCI, pais) {
        this.nombre = nombre;
        this.codigoUCI = codigoUCI;
        this.pais = pais;
        this.director = "";
        this.categoria = "";
        this.paginaWeb = "";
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

    async leerEquipo() {
        return fetch("js/recursos/lavuelta.json")
            .then(respuesta => respuesta.json())
            .then(datos => {
                const miEquipo = datos.equipos.find(equipo => equipo.codigo_uci === this.codigoUCI);
                this.alinearCiclistas(miEquipo.corredores);
            });
    }
    
    alinearCiclistas(corredores){
        corredores.forEach(element => {
            alineacion.add(new Ciclista(element.dorsal, element.nacionalidad, element.nacionalidad_codigo, element.nombre, element.apellidos, element.fecha_nacimiento));
        });
    }

}










class Ciclista{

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

    getNombreCompleto(){
        return this.nombre + " - " + this.apellidos; 
    }

    getDorsal(){
        return this.dorsal;
    }

    getInformacionAdicional(){
        return this.fecha_nacimiento + ", " + this.nacionalidad;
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