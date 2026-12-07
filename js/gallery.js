/* =====================================
   PHOTOBOOTH — MEMORY WALL
   Flip Card + Personalisation
===================================== */

(function () {
    "use strict";

    const DB_NAME = "photobooth-wall-db";
    const STORE_NAME = "strips";

    const wall = document.getElementById("galleryGrid");
    const emptyState = document.getElementById("emptyState");
    const stripCount = document.getElementById("stripCount");

    const modal = document.getElementById("stripModal");
    const modalContent = document.getElementById("modalContent");
    const modalImage = document.getElementById("modalImage");
    const modalDate = document.getElementById("modalDate");

    const flipCard = document.getElementById("flipCard");
    const flipButton = document.getElementById("modalFlip");

    const backName = document.getElementById("backName");
    const backMessage = document.getElementById("backMessage");

    const backPreviewName = document.getElementById("backPreviewName");
    const backPreviewMessage = document.getElementById("backPreviewMessage");

    const saveBackButton = document.getElementById("saveBackDetails");
    const backSaveStatus = document.getElementById("backSaveStatus");

    const closeModal = document.getElementById("closeModal");
    const backdrop = document.getElementById("modalBackdrop");

    const downloadButton = document.getElementById("modalDownload");
    const shareButton = document.getElementById("modalShare");
    const deleteButton = document.getElementById("modalDelete");

    const deleteModal = document.getElementById("deleteModal");
    const cancelDelete = document.getElementById("cancelDelete");
    const confirmDelete = document.getElementById("confirmDelete");
    const deleteBackdrop = document.getElementById("deleteBackdrop");

    /* CLOUDFLARE TURNSTILE */

const shareVerification =
    document.getElementById("shareVerification");

const turnstileWidget =
    document.getElementById("turnstileWidget");

const shareVerificationStatus =
    document.getElementById("shareVerificationStatus");

const TURNSTILE_SITE_KEY = "0x4AAAAAAGWsKHOvVekHcJ-x";

let turnstileWidgetId = null;
let shareInProgress = false;

    let db = null;
    let strips = [];
    let currentStrip = null;
    let showingBack = false;

    /* DATABASE */

    function openDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, 1);

            request.onsuccess = () => {
                db = request.result;
                resolve(db);
            };

            request.onerror = () => reject(request.error);

            request.onupgradeneeded = () => {
                const database = request.result;

                if (!database.objectStoreNames.contains(STORE_NAME)) {
                    database.createObjectStore(STORE_NAME, {
                        keyPath: "id"
                    });
                }
            };
        });
    }

    function loadStrips() {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(STORE_NAME, "readonly");
            const request = transaction.objectStore(STORE_NAME).getAll();

            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
    }

    function updateStripInDatabase(strip) {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(STORE_NAME, "readwrite");

            transaction.objectStore(STORE_NAME).put(strip);

            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
        });
    }

    /* DATE */

    function formatDate(dateValue) {
        if (!dateValue) return "A little memory";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "A little memory";
        }

        return date.toLocaleDateString("en-MY", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    /* TIME */

    function formatTime(dateValue) {
        if (!dateValue) return "";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        return date.toLocaleTimeString("en-MY", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    }

    /* RENDER WALL */

    function renderWall() {
        wall.innerHTML = "";

        stripCount.textContent = strips.length;
        emptyState.hidden = strips.length > 0;

        const rotations = [-5, 3, -2, 5, -4, 2, -3, 4];

        const tapeStyles = [
            "",
            "tape-pink",
            "tape-white",
            "tape-peach",
            "tape-lavender",
            "tape-yellow"
        ];

        strips.forEach((strip, index) => {
            if (!strip.image) return;

            const item = document.createElement("button");

            item.type = "button";
            item.className = "wall-strip";

            item.style.setProperty(
                "--rotation",
                rotations[index % rotations.length] + "deg"
            );

            item.setAttribute(
                "aria-label",
                "Open photostrip from " + formatDate(strip.createdAt)
            );

            /* TAPE */

            const tape = document.createElement("span");
            tape.className = "wall-tape";

            const tapeStyle = tapeStyles[index % tapeStyles.length];

            if (tapeStyle) {
                tape.classList.add(tapeStyle);
            }

            /* IMAGE */

            const image = document.createElement("img");

            image.className = "wall-strip-image";
            image.src = strip.thumbnail || strip.image;
            image.alt = "Saved photostrip";
            image.loading = "lazy";

            /* INFORMATION */

            const info = document.createElement("div");
            info.className = "wall-strip-info";

            const captionText = (
                typeof strip.caption === "string"
                    ? strip.caption.trim()
                    : ""
            );

            if (captionText) {
                const caption = document.createElement("div");

                caption.className = "wall-strip-caption";
                caption.textContent = captionText;

                info.appendChild(caption);
            }

            /* DATE */

            const date = document.createElement("div");
            date.className = "wall-strip-date";
            date.textContent = formatDate(strip.createdAt);

            /* TIME */

            const timeText = formatTime(strip.createdAt);

            info.appendChild(date);

            if (timeText) {
                const time = document.createElement("div");
                time.className = "wall-strip-time";
                time.textContent = timeText;

                info.appendChild(time);
            }

            /* ADD TO WALL */

            item.append(tape, image, info);

            item.addEventListener("click", () => openViewer(strip));

            wall.appendChild(item);
        });
    }

    /* BACK PREVIEW */

    function updateBackPreview() {
        backPreviewName.textContent = backName.value.trim();
        backPreviewMessage.textContent = backMessage.value.trim();
    }

    /* FLIP */

    function setFlipState(flipped) {
        showingBack = flipped;

        flipCard.classList.toggle("is-flipped", flipped);
        modalContent.classList.toggle("showing-back", flipped);

        flipButton.innerHTML = flipped
            ? "<span>↻</span> View front"
            : "<span>↻</span> Flip photostrip";
    }

    flipButton.addEventListener("click", () => {
        setFlipState(!showingBack);
    });

    backName.addEventListener("input", updateBackPreview);
    backMessage.addEventListener("input", updateBackPreview);

    /* OPEN VIEWER */

    function openViewer(strip) {
        currentStrip = strip;

        modalImage.src = strip.image;
        modalDate.textContent = formatDate(strip.createdAt);

        const details = strip.backDetails || {};

        backName.value = details.name || "";
        backMessage.value = details.message || "";

        updateBackPreview();

        backSaveStatus.textContent = "";

        setFlipState(false);

        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");

        document.body.style.overflow = "hidden";

        closeModal.focus();
    }

    /* SIZE CARD TO MATCH ORIGINAL IMAGE */

    function updateCardSize() {
        if (!modalImage.naturalWidth || !modalImage.naturalHeight) {
            return;
        }

        const ratio =
            modalImage.naturalWidth / modalImage.naturalHeight;

        const maxHeight = Math.min(
            window.innerHeight * 0.46,
            460
        );

        const maxWidth = Math.min(
            260,
            window.innerWidth * 0.72
        );

        let width = Math.min(maxWidth, maxHeight * ratio);
        let height = width / ratio;

        if (height > maxHeight) {
            height = maxHeight;
            width = height * ratio;
        }

        flipCard.style.width = width + "px";
        flipCard.style.height = height + "px";
    }

    modalImage.addEventListener("load", updateCardSize);
    window.addEventListener("resize", updateCardSize);

    /* SAVE PERSONALISATION */

    saveBackButton.addEventListener("click", async () => {
        if (!currentStrip) return;

        const originalText = saveBackButton.textContent;

        saveBackButton.disabled = true;
        saveBackButton.textContent = "Saving...";

        try {
            currentStrip.backDetails = {
                name: backName.value.trim(),
                message: backMessage.value.trim()
            };

            await updateStripInDatabase(currentStrip);

            const index = strips.findIndex(
                strip => strip.id === currentStrip.id
            );

            if (index !== -1) {
                strips[index] = currentStrip;
            }

            updateBackPreview();

            backSaveStatus.textContent =
                "Your personalisation has been saved.";

        } catch (error) {
            console.error("Unable to save personalisation:", error);

            backSaveStatus.textContent =
                "Unable to save. Please try again.";

        } finally {
            saveBackButton.disabled = false;
            saveBackButton.textContent = originalText;
        }
    });

    /* CLOSE VIEWER */

    function hideViewer() {
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");

        document.body.style.overflow = "";

        currentStrip = null;

        setFlipState(false);
    }

    closeModal.addEventListener("click", hideViewer);
    backdrop.addEventListener("click", hideViewer);

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            if (deleteModal.classList.contains("open")) {
                hideDeleteConfirmation();
            } else if (modal.classList.contains("open")) {
                hideViewer();
            }
        }
    });

    /* TEXT WRAPPING FOR EXPORTED IMAGE */

    function wrapText(ctx, text, maxWidth) {
        const words = text.split(/\s+/);
        const lines = [];

        let line = "";

        words.forEach(word => {
            const testLine = line
                ? line + " " + word
                : word;

            if (
                ctx.measureText(testLine).width > maxWidth &&
                line
            ) {
                lines.push(line);
                line = word;
            } else {
                line = testLine;
            }
        });

        if (line) lines.push(line);

        return lines;
    }

    /* DRAW SOFT GRADIENT */

    function drawBackGradient(ctx, width, height) {
        const base = ctx.createLinearGradient(
            0, 0, width, height
        );

        base.addColorStop(0, "#FFF9F6");
        base.addColorStop(0.48, "#F8EDEF");
        base.addColorStop(1, "#F1EAF6");

        ctx.fillStyle = base;
        ctx.fillRect(0, 0, width, height);

        /*
           These glow positions and colours correspond
           to the radial gradients in gallery.css.
        */

        const glows = [
            {
                x: width * 0.12,
                y: height * 0.12,
                radius: width * 0.48,
                colour: "rgba(244,210,216,0.95)"
            },
            {
                x: width * 0.90,
                y: height * 0.20,
                radius: width * 0.45,
                colour: "rgba(246,222,201,0.90)"
            },
            {
                x: width * 0.78,
                y: height * 0.90,
                radius: width * 0.48,
                colour: "rgba(218,207,235,0.90)"
            }
        ];

        glows.forEach(glow => {
            const gradient = ctx.createRadialGradient(
                glow.x,
                glow.y,
                0,
                glow.x,
                glow.y,
                glow.radius
            );

            gradient.addColorStop(0, glow.colour);
            gradient.addColorStop(1, "rgba(255,255,255,0)");

            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, width, height);
        });
    }

    /* CREATE BACK IMAGE */

    function createBackBlob() {
        return new Promise((resolve, reject) => {
            if (!currentStrip) {
                reject(new Error("No photostrip selected."));
                return;
            }

            const image = new Image();

            image.onload = () => {
                const ratio =
                    image.naturalWidth / image.naturalHeight;

                const width = 900;
                const height = Math.round(width / ratio);

                const canvas = document.createElement("canvas");

                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext("2d");

                if (!ctx) {
                    reject(new Error("Canvas is unavailable."));
                    return;
                }

                const centerX = width / 2;

                /*
                   SCALE SYSTEM

                   The preview uses container query units.
                   The export uses the same percentages of
                   the canvas width, so the proportions stay
                   consistent across different strip ratios.
                */

                const scale = width / 900;

                /* BACKGROUND */

                drawBackGradient(ctx, width, height);

                /* BRAND */

                const first = "photo";
                const second = "booth.";

                const brandFontSize = 57 * scale;

                ctx.font = `600 ${brandFontSize}px Georgia`;

                const firstWidth = ctx.measureText(first).width;
                const secondWidth = ctx.measureText(second).width;

                const startX =
                    centerX - (firstWidth + secondWidth) / 2;

                ctx.textAlign = "left";
                ctx.textBaseline = "middle";

                ctx.fillStyle = "#302C2C";
                ctx.fillText(
                    first,
                    startX,
                    height * 0.12
                );

                ctx.fillStyle = "#BD7D8C";
                ctx.fillText(
                    second,
                    startX + firstWidth,
                    height * 0.12
                );

                /* CLUB NAME */

                ctx.textAlign = "center";
                ctx.fillStyle = "#947C78";
                ctx.font = `600 ${21 * scale}px Arial`;

                ctx.fillText(
                    "PCGHS STEM CLUB",
                    centerX,
                    height * 0.17
                );

                /* PERSONAL DETAILS */

                const name =
                    currentStrip.backDetails?.name?.trim() || "";

                const message =
                    currentStrip.backDetails?.message?.trim() || "";

                if (name || message) {
                    const sections = [];

                    const maxTextWidth = width * 0.76;

                    /* NAME */

                    if (name) {
                        let fontSize = 38 * scale;

                        ctx.font = `500 ${fontSize}px Georgia`;

                        let lines = wrapText(
                            ctx,
                            name,
                            maxTextWidth
                        );

                        while (
                            lines.length > 3 &&
                            fontSize > 25 * scale
                        ) {
                            fontSize -= 2 * scale;

                            ctx.font = `500 ${fontSize}px Georgia`;

                            lines = wrapText(
                                ctx,
                                name,
                                maxTextWidth
                            );
                        }

                        sections.push({
                            lines,
                            font: `500 ${fontSize}px Georgia`,
                            color: "#765C64",
                            lineHeight: fontSize * 1.4
                        });
                    }

                    /* MESSAGE */

                    if (message) {
                        let fontSize = 25 * scale;

                        ctx.font = `${fontSize}px Arial`;

                        let lines = wrapText(
                            ctx,
                            message,
                            maxTextWidth
                        );

                        while (
                            lines.length > 6 &&
                            fontSize > 18 * scale
                        ) {
                            fontSize -= 1 * scale;

                            ctx.font = `${fontSize}px Arial`;

                            lines = wrapText(
                                ctx,
                                message,
                                maxTextWidth
                            );
                        }

                        sections.push({
                            lines,
                            font: `${fontSize}px Arial`,
                            color: "#806F75",
                            lineHeight: fontSize * 1.65
                        });
                    }

                    /* SPACING */

                    const sectionGap = 20 * scale;

                    const totalHeight = sections.reduce(
                        (total, section) => {
                            return total +
                                section.lines.length * section.lineHeight;
                        },
                        0
                    ) + (sections.length > 1 ? sectionGap : 0);

                    let y = height * 0.53 - totalHeight / 2;

                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";

                    sections.forEach((section, index) => {
                        ctx.font = section.font;
                        ctx.fillStyle = section.color;

                        section.lines.forEach(line => {
                            ctx.fillText(line, centerX, y);
                            y += section.lineHeight;
                        });

                        if (index < sections.length - 1) {
                            y += sectionGap;
                        }
                    });
                }

                /* EXPORT */

                canvas.toBlob(blob => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error("Unable to create image."));
                    }
                }, "image/png");
            };

            image.onerror = () => {
                reject(new Error("Unable to load photostrip."));
            };

            image.src = currentStrip.image;
        });
    }

    /* GET CURRENT SIDE AS IMAGE */

    async function getCurrentSideBlob() {
        if (!currentStrip) {
            throw new Error("No photostrip selected.");
        }

        if (showingBack) {
            return await createBackBlob();
        }

        const response = await fetch(currentStrip.image);

        if (!response.ok) {
            throw new Error("Unable to load photostrip.");
        }

        return await response.blob();
    }

    /* SAVE IMAGE */

    async function saveImage() {
        if (!currentStrip) return;

        try {
            const blob = await getCurrentSideBlob();
            const url = URL.createObjectURL(blob);

            const side = showingBack ? "back" : "front";

            const link = document.createElement("a");

            link.href = url;
            link.download =
                "photobooth-memory-" +
                currentStrip.id +
                "-" +
                side +
                ".png";

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => URL.revokeObjectURL(url), 1500);

        } catch (error) {
            console.error("Save failed:", error);
            alert("Unable to save this image. Please try again.");
        }
    }

  downloadButton.addEventListener("click", saveImage);
shareButton.addEventListener("click", openShareVerification);
    

/* SHARE VERIFICATION */

function openShareVerification() {
    if (!currentStrip || shareInProgress) return;

    if (!window.turnstile) {
        alert("Security verification is unavailable. Please refresh the page.");
        return;
    }

    shareVerification.hidden = false;
    shareVerificationStatus.textContent =
        "Please complete the security check.";

    if (turnstileWidgetId !== null) {
        window.turnstile.reset(turnstileWidgetId);
        return;
    }

    turnstileWidgetId = window.turnstile.render(
        "#turnstileWidget",
        {
            sitekey: TURNSTILE_SITE_KEY,
            action: "share",

            callback: function (token) {
                shareImage(token);
            },

            "expired-callback": function () {
                shareVerificationStatus.textContent =
                    "Verification expired. Please try again.";
            },

            "error-callback": function () {
                shareVerificationStatus.textContent =
                    "Verification failed. Please try again.";
            }
        }
    );
}

/* SHARE IMAGE */

async function shareImage(turnstileToken) {
    if (!currentStrip || shareInProgress) return;

    shareInProgress = true;
    shareVerificationStatus.textContent = "Creating your share link...";

    try {
        if (
            typeof currentStrip.image !== "string" ||
            !currentStrip.image.startsWith("data:image/")
        ) {
            throw new Error("Photostrip image is unavailable.");
        }

        const { data, error } =
            await window.photoboothSupabase.functions.invoke(
                "create-share",
                {
                    body: {
                        imageDataUrl: currentStrip.image,
                        caption: currentStrip.caption || null,
                        turnstileToken: turnstileToken
                    }
                }
            );

        if (error) throw error;

        if (!data || !data.success || !data.shareToken) {
            throw new Error(
                data?.error || "Could not create share link."
            );
        }

        const shareUrl = new URL(
            "shared.html",
            window.location.href
        );

        shareUrl.searchParams.set("token", data.shareToken);

        const link = shareUrl.href;

        try {
            await navigator.clipboard.writeText(link);
            alert("Your share link has been copied!");
        } catch {
            prompt("Copy your photobooth share link:", link);
        }

        shareVerification.hidden = true;
        shareVerificationStatus.textContent = "";

        window.turnstile.reset(turnstileWidgetId);

    } catch (error) {
        console.error("Share link creation failed:", error);

        shareVerificationStatus.textContent =
            error.message || "Unable to create your share link.";

        if (turnstileWidgetId !== null) {
            window.turnstile.reset(turnstileWidgetId);
        }

    } finally {
        shareInProgress = false;
    }
}
    /* DELETE CONFIRMATION */

    function showDeleteConfirmation() {
        deleteModal.classList.add("open");
        deleteModal.setAttribute("aria-hidden", "false");
    }

    function hideDeleteConfirmation() {
        deleteModal.classList.remove("open");
        deleteModal.setAttribute("aria-hidden", "true");
    }

    deleteButton.addEventListener("click", showDeleteConfirmation);
    cancelDelete.addEventListener("click", hideDeleteConfirmation);
    deleteBackdrop.addEventListener("click", hideDeleteConfirmation);

    /* DELETE FROM DATABASE */

    confirmDelete.addEventListener("click", () => {
        if (!currentStrip || !db) return;

        const deletedId = currentStrip.id;

        const transaction = db.transaction(
            STORE_NAME,
            "readwrite"
        );

        transaction.objectStore(STORE_NAME).delete(deletedId);

        transaction.oncomplete = () => {
            strips = strips.filter(
                strip => strip.id !== deletedId
            );

            hideDeleteConfirmation();
            hideViewer();
            renderWall();
        };

        transaction.onerror = () => {
            alert(
                "Unable to delete this memory. Please try again."
            );
        };
    });

 

    /* INITIALISE */

    async function initialise() {
        try {
            await openDatabase();

            strips = await loadStrips();

            strips.sort((a, b) => {
                return new Date(b.createdAt) - new Date(a.createdAt);
            });

            renderWall();

        } catch (error) {
            console.error("Photobooth Wall error:", error);

            wall.innerHTML = `
                <p style="text-align:center;color:#A06464;">
                    Unable to load your memories. Please refresh the page.
                </p>
            `;
        }
    }

    initialise();

})();
