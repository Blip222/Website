$(function() {

    $("#button").on('click', function() {

        $("#button").css({
            color: `rgb(${Math.floor(Math.random()*255)}, ${Math.floor(Math.random()*255)}, ${Math.floor(Math.random()*255)})`
        });

    });

});