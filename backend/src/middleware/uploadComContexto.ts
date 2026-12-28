import { AsyncResource } from 'async_hooks';
import type { RequestHandler } from 'express';
import type { Multer } from 'multer';

/**
 * O multer chama o próximo passo a partir dos eventos do stream da
 * requisição. Quando o arquivo chega em pedaços (uma foto de celular), esse
 * passo roda fora do contexto da requisição e a empresa de quem está logado
 * some (scoped() falha). Aqui o próximo passo fica preso ao contexto de
 * quando o upload começou.
 */
export function manterContexto(mw: RequestHandler): RequestHandler {
  return (req, res, next) => mw(req, res, AsyncResource.bind(next));
}

/** Mesmo multer, com todas as formas de upload mantendo o contexto. */
export function multerComContexto(instancia: Multer): Multer {
  return {
    single: (campo) => manterContexto(instancia.single(campo)),
    array: (campo, max) => manterContexto(instancia.array(campo, max)),
    fields: (campos) => manterContexto(instancia.fields(campos)),
    any: () => manterContexto(instancia.any()),
    none: () => manterContexto(instancia.none()),
  };
}
