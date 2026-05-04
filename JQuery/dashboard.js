$(function () {
    // -----------------------------
    // STATE
    // -----------------------------
    const canvas = document.querySelector(".canvas");
    const dashboard = document.querySelector(".dashboard");
    const toolbox = document.querySelector(".toolBox");

    let zoom = 1;
    const zoomStep = 0.1;
    const minZoom = 0.3;
    const maxZoom = 2;

    let isPanning = false;
    let panStartX = 0;
    let panStartY = 0;
    let panScrollLeft = 0;
    let panScrollTop = 0;
    let spaceDown = false;

    let activeWidget = null;
    let dragMode = null; // "move" or "resize"
    let resizeDir = null;

    let dragStartMouseX = 0;
    let dragStartMouseY = 0;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartW = 0;
    let dragStartH = 0;

    const GRID_BASE = 20;
    const AUTO_EXPAND_PADDING = 200;
    const AUTO_EXPAND_STEP = 1000;
    const MIN_SIZE = 40;
    const EDGE_MARGIN = 6; // px for resize detection

    // Toolbox drag state
    let toolboxDrag = null; // { ghostEl, sourceEl }

    function getGrid() {
        return GRID_BASE;
    }

    // -----------------------------
    // WORLD-SPACE HELPERS
    // -----------------------------
    function setZoom(z) {
        zoom = Math.max(minZoom, Math.min(maxZoom, z));
        canvas.style.setProperty("--zoom", zoom);
    }

    function screenToWorld(dx, dy) {
        return {
            dx: dx / zoom,
            dy: dy / zoom
        };
    }

    function snapToGrid(value) {
        const g = getGrid();
        return Math.round(value / g) * g;
    }

    function ensureCanvasFitsWidget(x, y, w, h) {
        if (x + w + AUTO_EXPAND_PADDING > canvas.offsetWidth) {
            canvas.style.width = (canvas.offsetWidth + AUTO_EXPAND_STEP) + "px";
        }
        if (y + h + AUTO_EXPAND_PADDING > canvas.offsetHeight) {
            canvas.style.height = (canvas.offsetHeight + AUTO_EXPAND_STEP) + "px";
        }
    }

    // -----------------------------
    // WIDGET MODEL + RENDERING
    // -----------------------------
    function initWidget(el) {
        // Read CSS values directly (bulletproof)
        const style = getComputedStyle(el);

        el.dataset.x = parseFloat(style.left);
        el.dataset.y = parseFloat(style.top);
        el.dataset.w = parseFloat(style.width);
        el.dataset.h = parseFloat(style.height);

        renderWidget(el);
    }

    function renderWidget(el) {
        const x = parseFloat(el.dataset.x);
        const y = parseFloat(el.dataset.y);
        const w = parseFloat(el.dataset.w);
        const h = parseFloat(el.dataset.h);

        el.style.left = x + "px";
        el.style.top = y + "px";
        el.style.width = w + "px";
        el.style.height = h + "px";
        el.style.lineHeight = h + "px";
    }

    // -----------------------------
    // RESIZE DIRECTION DETECTION
    // -----------------------------
    function getResizeDir(widget, e) {
        const rect = widget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        let dir = "";

        if (y <= EDGE_MARGIN) dir += "n";
        else if (y >= rect.height - EDGE_MARGIN) dir += "s";

        if (x <= EDGE_MARGIN) dir += "w";
        else if (x >= rect.width - EDGE_MARGIN) dir += "e";

        return dir || null;
    }

    function updateCursorForHover(e) {
        if (spaceDown) {
            canvas.style.cursor = "default";
            return;
        }

        const target = e.target.closest(".screen");
        if (!target) {
            canvas.style.cursor = "default";
            return;
        }

        const dir = getResizeDir(target, e);
        if (!dir) {
            canvas.style.cursor = "move";
        } else {
            canvas.style.cursor = dir + "-resize";
        }
    }

    // -----------------------------
    // DRAG / RESIZE HANDLERS
    // -----------------------------
    function onCanvasMouseDown(e) {
        if (spaceDown) return; // panning takes priority
        if (e.button !== 0) return;

        const widget = e.target.closest(".screen");
        if (!widget) return;

        e.preventDefault();
        activeWidget = widget;

        dragStartMouseX = e.clientX;
        dragStartMouseY = e.clientY;

        dragStartX = parseFloat(widget.dataset.x);
        dragStartY = parseFloat(widget.dataset.y);
        dragStartW = parseFloat(widget.dataset.w);
        dragStartH = parseFloat(widget.dataset.h);

        const dir = getResizeDir(widget, e);
        if (dir) {
            dragMode = "resize";
            resizeDir = dir;
        } else {
            dragMode = "move";
            resizeDir = null;
        }

        document.addEventListener("mousemove", onDocumentMouseMove);
        document.addEventListener("mouseup", onDocumentMouseUp);
    }

    function onDocumentMouseMove(e) {
        if (!activeWidget || !dragMode) return;

        const dxScreen = e.clientX - dragStartMouseX;
        const dyScreen = e.clientY - dragStartMouseY;
        const { dx, dy } = screenToWorld(dxScreen, dyScreen);

        if (dragMode === "move") {
            let newX = dragStartX + dx;
            let newY = dragStartY + dy;

            newX = snapToGrid(newX);
            newY = snapToGrid(newY);

            const w = parseFloat(activeWidget.dataset.w);
            const h = parseFloat(activeWidget.dataset.h);

            newX = Math.max(0, newX);
            newY = Math.max(0, newY);

            activeWidget.dataset.x = newX;
            activeWidget.dataset.y = newY;

            ensureCanvasFitsWidget(newX, newY, w, h);
            renderWidget(activeWidget);
        } else if (dragMode === "resize") {
            let x = dragStartX;
            let y = dragStartY;
            let w = dragStartW;
            let h = dragStartH;

            if (resizeDir.includes("e")) {
                w = dragStartW + dx;
            }
            if (resizeDir.includes("s")) {
                h = dragStartH + dy;
            }
            if (resizeDir.includes("w")) {
                w = dragStartW - dx;
                x = dragStartX + dx;
            }
            if (resizeDir.includes("n")) {
                h = dragStartH - dy;
                y = dragStartY + dy;
            }

            w = Math.max(MIN_SIZE, w);
            h = Math.max(MIN_SIZE, h);

            x = snapToGrid(x);
            y = snapToGrid(y);
            w = snapToGrid(w);
            h = snapToGrid(h);

            x = Math.max(0, x);
            y = Math.max(0, y);

            activeWidget.dataset.x = x;
            activeWidget.dataset.y = y;
            activeWidget.dataset.w = w;
            activeWidget.dataset.h = h;

            ensureCanvasFitsWidget(x, y, w, h);
            renderWidget(activeWidget);
        }
    }

    function onDocumentMouseUp() {
        activeWidget = null;
        dragMode = null;
        resizeDir = null;
        document.removeEventListener("mousemove", onDocumentMouseMove);
        document.removeEventListener("mouseup", onDocumentMouseUp);
    }

    // -----------------------------
    // ZOOM
    // -----------------------------
    dashboard.addEventListener("wheel", function (e) {
        if (!e.ctrlKey) return;

        e.preventDefault();

        const delta = e.deltaY < 0 ? zoomStep : -zoomStep;
        let newZoom = zoom + delta;
        newZoom = Math.max(minZoom, Math.min(maxZoom, newZoom));

        setZoom(newZoom);
    }, { passive: false });

    // -----------------------------
    // PANNING
    // -----------------------------
    document.addEventListener("keydown", function (e) {
        if (e.code === "Space" && !spaceDown) {
            e.preventDefault();
            spaceDown = true;
            dashboard.classList.add("panning");
        }
    });

    document.addEventListener("keyup", function (e) {
        if (e.code === "Space") {
            spaceDown = false;
            dashboard.classList.remove("panning");
        }
    });

    dashboard.addEventListener("mousedown", function (e) {
        if (!spaceDown || e.button !== 0) return;

        isPanning = true;
        panStartX = e.clientX;
        panStartY = e.clientY;
        panScrollLeft = dashboard.scrollLeft;
        panScrollTop = dashboard.scrollTop;

        document.addEventListener("mousemove", onPanMouseMove);
        document.addEventListener("mouseup", onPanMouseUp);
    });

    function onPanMouseMove(e) {
        if (!isPanning) return;
        const dx = e.clientX - panStartX;
        const dy = e.clientY - panStartY;
        dashboard.scrollLeft = panScrollLeft - dx;
        dashboard.scrollTop = panScrollTop - dy;
    }

    function onPanMouseUp() {
        isPanning = false;
        document.removeEventListener("mousemove", onPanMouseMove);
        document.removeEventListener("mouseup", onPanMouseUp);
    }

    document.addEventListener("keydown", function (e) {
        if (e.code === "Space" && !spaceDown) {
            e.preventDefault(); // stops scrolling
            spaceDown = true;
            dashboard.classList.add("panning");
        }
    });

    document.addEventListener("keypress", function (e) {
        if (e.code === "Space") {
            e.preventDefault(); // also needed in some browsers
        }
    });

    document.addEventListener("keyup", function (e) {
        if (e.code === "Space") {
            spaceDown = false;
            dashboard.classList.remove("panning");
        }
    });


    // -----------------------------
    // TOOLBOX DRAG → CREATE WIDGET
    // -----------------------------
    toolbox.addEventListener("mousedown", function (e) {
        const item = e.target.closest(".widget");
        if (!item || e.button !== 0) return;

        e.preventDefault();

        const ghost = item.cloneNode(true);
        ghost.classList.add("toolbox-ghost");
        document.body.appendChild(ghost);

        toolboxDrag = { ghostEl: ghost, sourceEl: item };

        moveGhost(e.clientX, e.clientY);

        document.addEventListener("mousemove", onToolboxDragMove);
        document.addEventListener("mouseup", onToolboxDragEnd);
    });

    function moveGhost(x, y) {
        if (!toolboxDrag) return;
        const g = toolboxDrag.ghostEl;
        g.style.left = x - g.offsetWidth / 2 + "px";
        g.style.top = y - g.offsetHeight / 2 + "px";
    }

    function onToolboxDragMove(e) {
        if (!toolboxDrag) return;
        moveGhost(e.clientX, e.clientY);
    }

    function onToolboxDragEnd(e) {
        if (!toolboxDrag) return;

        const ghost = toolboxDrag.ghostEl;
        ghost.remove();

        const canvasRect = canvas.getBoundingClientRect();
        const insideCanvas =
            e.clientX >= canvasRect.left &&
            e.clientX <= canvasRect.right &&
            e.clientY >= canvasRect.top &&
            e.clientY <= canvasRect.bottom;

        if (insideCanvas) {
            const xWorld = (e.clientX - canvasRect.left) / zoom;
            const yWorld = (e.clientY - canvasRect.top) / zoom;

            const newEl = document.createElement("div");
            newEl.className = "screen";
            newEl.textContent = toolboxDrag.sourceEl.textContent || "Widget";

            newEl.dataset.x = snapToGrid(xWorld);
            newEl.dataset.y = snapToGrid(yWorld);
            newEl.dataset.w = 100;
            newEl.dataset.h = 100;

            canvas.appendChild(newEl);
            renderWidget(newEl);
        }

        toolboxDrag = null;
        document.removeEventListener("mousemove", onToolboxDragMove);
        document.removeEventListener("mouseup", onToolboxDragEnd);
    }

    // -----------------------------
    // INIT EXISTING WIDGETS
    // -----------------------------
    setTimeout(() => {
        document.querySelectorAll(".screen").forEach(initWidget);
        setZoom(1);
    }, 0);

    // Events
    canvas.addEventListener("mousedown", onCanvasMouseDown);
    canvas.addEventListener("mousemove", updateCursorForHover);
});