from typing import Literal

import httpx
from fastapi import APIRouter, HTTPException

from config import HOME_ASSISTANT_TOKEN, P1S_LIGHT_ENTITY
from services.home_assistant_service import (
    call_home_assistant_service,
    check_home_assistant_status,
    get_home_assistant_entity,
)

router = APIRouter(
    prefix="/api/home-assistant",
    tags=["Home Assistant"],
)


@router.get("/status")
async def get_home_assistant_status():
    return await check_home_assistant_status()


@router.get("/p1s-light")
async def get_p1s_light():
    headers = {"Authorization": f"Bearer {HOME_ASSISTANT_TOKEN}"}

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            entity = await get_home_assistant_entity(
                client, P1S_LIGHT_ENTITY, headers
            )
    except httpx.HTTPError as exc:
        raise HTTPException(502, "Could not read the P1S light from Home Assistant") from exc

    return {"state": entity["state"]}


@router.post("/p1s-light/{state}")
async def set_p1s_light(state: Literal["on", "off"]):
    try:
        await call_home_assistant_service(
            "light", f"turn_{state}", P1S_LIGHT_ENTITY
        )
    except httpx.HTTPError as exc:
        raise HTTPException(502, "Home Assistant could not switch the P1S light") from exc

    return {"ok": True}