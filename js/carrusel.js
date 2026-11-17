"use strict";

class Carrusel {

    busqueda;
    actual;
    maximo;
    fotografias;

    constructor() {
        this.busqueda = "lavuelta2026";
        this.actual = 0;
        this.maximo = 4;
        this.fotografias = [];
    }

    getFotografias() {
        const flickrAPI = "https://api.flickr.com/services/feeds/photos_public.gne?jsoncallback=?";
        //bind() permite que this dentro de la función de done sea el objeto Carrusel
        $.getJSON(flickrAPI,
                {
                    tags: this.busqueda,
                    tagmode: "any",
                    format: "json"
                })
            .done(function(data) {
                this.procesarJSONFotografias(data);
            }.bind(this));
    }

    procesarJSONFotografias(datos) {
        $.each(datos.items, function(i, item) {
            //El feed devuelve las fotos con el sufijo _m (240 px): _z es el tamaño de 640 px
            const url = item.media.m.replace("_m.", "_z.");
            if (!this.fotografias.some(fotografia => fotografia.url === url)) {
                this.fotografias.push({ url: url, titulo: item.title });
            }
            if (this.fotografias.length > this.maximo) {
                return false;
            }
        }.bind(this));

        if (this.fotografias.length === 0) return;
        this.mostrarFotografias();
    }

    getAlternativo(fotografia) {
        return "Fotografía de La Vuelta 2026 publicada en Flickr: " + fotografia.titulo;
    }

    mostrarFotografias() {
        const fotografia = this.fotografias[this.actual];

        const articulo = $("<article></article>");
        articulo.append($("<h2></h2>").text("Instantáneas de LaVuelta"));
        articulo.append($("<img />").attr("src", fotografia.url).attr("alt", this.getAlternativo(fotografia)));

        $("main > h2").after(articulo);

        //bind() permite que this dentro de cambiarFotografia sea el objeto Carrusel
        //Si no se usase bind() this sería el objeto window
        setInterval(this.cambiarFotografia.bind(this), 3000);
    }

    cambiarFotografia() {
        this.actual++;
        if (this.actual > this.maximo) {
            this.actual = 0;
        }
        const fotografia = this.fotografias[this.actual];
        $("article h2 + img").attr("src", fotografia.url).attr("alt", this.getAlternativo(fotografia));
    }
}

const carrusel = new Carrusel();
carrusel.getFotografias();
