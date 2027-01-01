/* SDL2/Emscripten platform layer for the original GPL Doom software renderer. */
#include <stdlib.h>
#include <string.h>
#include <SDL2/SDL.h>

#include "doomdef.h"
#include "doomstat.h"
#include "d_event.h"
#include "d_main.h"
#include "i_system.h"
#include "i_video.h"
#include "v_video.h"

static SDL_Window *window;
static SDL_Renderer *renderer;
static SDL_Texture *texture;
static Uint32 palette[256];

static int translate_key(SDL_Keycode key)
{
    switch (key) {
    case SDLK_LEFT: return KEY_LEFTARROW;
    case SDLK_RIGHT: return KEY_RIGHTARROW;
    case SDLK_UP: return KEY_UPARROW;
    case SDLK_DOWN: return KEY_DOWNARROW;
    case SDLK_ESCAPE: return KEY_ESCAPE;
    case SDLK_RETURN: return KEY_ENTER;
    case SDLK_TAB: return KEY_TAB;
    case SDLK_BACKSPACE: return KEY_BACKSPACE;
    case SDLK_LSHIFT: case SDLK_RSHIFT: return KEY_RSHIFT;
    case SDLK_LCTRL: case SDLK_RCTRL: return KEY_RCTRL;
    case SDLK_LALT: case SDLK_RALT: return KEY_RALT;
    default:
        if (key >= SDLK_F1 && key <= SDLK_F10) return KEY_F1 + key - SDLK_F1;
        if (key == SDLK_F11) return KEY_F11;
        if (key == SDLK_F12) return KEY_F12;
        return key >= 32 && key <= 126 ? key : 0;
    }
}

void I_InitGraphics(void)
{
    if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_EVENTS) < 0)
        I_Error("SDL_Init failed: %s", SDL_GetError());

    window = SDL_CreateWindow("DOOM", SDL_WINDOWPOS_UNDEFINED,
                              SDL_WINDOWPOS_UNDEFINED, SCREENWIDTH,
                              SCREENHEIGHT, 0);
    if (!window) I_Error("SDL window: %s", SDL_GetError());
    renderer = SDL_CreateRenderer(window, -1, SDL_RENDERER_SOFTWARE);
    if (!renderer) I_Error("SDL renderer: %s", SDL_GetError());
    texture = SDL_CreateTexture(renderer, SDL_PIXELFORMAT_ARGB8888,
                                SDL_TEXTUREACCESS_STREAMING, SCREENWIDTH,
                                SCREENHEIGHT);
    if (!window || !renderer || !texture)
        I_Error("SDL video setup failed: %s", SDL_GetError());
}

void I_ShutdownGraphics(void)
{
    if (texture) SDL_DestroyTexture(texture);
    if (renderer) SDL_DestroyRenderer(renderer);
    if (window) SDL_DestroyWindow(window);
    texture = 0; renderer = 0; window = 0;
    SDL_QuitSubSystem(SDL_INIT_VIDEO | SDL_INIT_EVENTS);
}

void I_SetPalette(byte *pal)
{
    int i;
    for (i = 0; i < 256; ++i)
        palette[i] = 0xff000000u | ((Uint32)pal[i * 3] << 16) |
                     ((Uint32)pal[i * 3 + 1] << 8) | pal[i * 3 + 2];
}

void I_UpdateNoBlit(void) {}

void I_FinishUpdate(void)
{
    Uint32 *pixels;
    int pitch, x, y;
    if (SDL_LockTexture(texture, 0, (void **)&pixels, &pitch) == 0) {
        pitch /= (int)sizeof(Uint32);
        for (y = 0; y < SCREENHEIGHT; ++y)
            for (x = 0; x < SCREENWIDTH; ++x)
                pixels[y * pitch + x] = palette[screens[0][y * SCREENWIDTH + x]];
        SDL_UnlockTexture(texture);
    }
    SDL_RenderClear(renderer);
    SDL_RenderCopy(renderer, texture, 0, 0);
    SDL_RenderPresent(renderer);
}

void I_StartFrame(void) {}

void I_StartTic(void)
{
    SDL_Event event;
    event_t doom_event;
    while (SDL_PollEvent(&event)) {
        if (event.type == SDL_QUIT) I_Quit();
        if (event.type == SDL_KEYDOWN || event.type == SDL_KEYUP) {
            doom_event.type = event.type == SDL_KEYDOWN ? ev_keydown : ev_keyup;
            doom_event.data1 = translate_key(event.key.keysym.sym);
            if (!doom_event.data1 || event.key.repeat) continue;
            doom_event.data2 = doom_event.data3 = 0;
            D_PostEvent(&doom_event);
        }
    }
}

void I_ReadScreen(byte *scr) { memcpy(scr, screens[0], SCREENWIDTH * SCREENHEIGHT); }
