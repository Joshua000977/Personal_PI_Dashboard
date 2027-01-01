from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field, validator

from services import filament_service

FilamentStatus = Literal["maybe", "wanted", "ordered", "at_home", "empty"]

COLOR_PATTERN = "^#[0-9a-fA-F]{6}$"
URL_PATTERN = "^https?://"
TAG_PATTERN = "^[0-9A-F]{32}$"

router = APIRouter(
    prefix="/api/filaments",
    tags=["Filaments"],
)


class FilamentCreateRequest(BaseModel):
    brand: str = ""
    material: str = Field(min_length=1)
    name: str = Field(min_length=1)
    color_name: str | None = None
    color_hex: str | None = Field(None, regex=COLOR_PATTERN)
    full_weight_g: int = Field(1000, gt=0)
    status: FilamentStatus = "wanted"
    remaining_g: int | None = Field(None, ge=0)
    location: str | None = None
    price: float | None = Field(None, ge=0)
    price_max: float | None = Field(None, ge=0)
    projects: str | None = None
    feed_from: str | None = None
    hardened_nozzle: bool = False
    shop_url: str | None = Field(None, regex=URL_PATTERN)
    note: str | None = None
    quantity: int = Field(1, ge=1, le=20)
    barcode: str | None = None
    tag_uid: str | None = Field(None, regex=TAG_PATTERN)

    class Config:
        anystr_strip_whitespace = True

    @validator("barcode")
    def check_barcode(cls, value):
        if value is None:
            return None

        return filament_service.normalize_barcode(value)


class BarcodeRequest(BaseModel):
    barcode: str

    @validator("barcode")
    def check_barcode(cls, value):
        return filament_service.normalize_barcode(value)


class TagRequest(BaseModel):
    tag_uid: str = Field(regex=TAG_PATTERN)
    brand: str = "Bambu Lab"
    material: str = Field(min_length=1, max_length=16)
    name: str = Field(min_length=1, max_length=16)
    color_hex: str | None = Field(None, regex=COLOR_PATTERN)
    full_weight_g: int = Field(1000, gt=0)


class FilamentUpdateRequest(BaseModel):
    brand: str | None = None
    material: str | None = Field(None, min_length=1)
    name: str | None = Field(None, min_length=1)
    color_name: str | None = None
    color_hex: str | None = Field(None, regex=COLOR_PATTERN)
    full_weight_g: int | None = Field(None, gt=0)
    status: FilamentStatus | None = None
    remaining_g: int | None = Field(None, ge=0)
    location: str | None = None
    price: float | None = Field(None, ge=0)
    price_max: float | None = Field(None, ge=0)
    projects: str | None = None
    feed_from: str | None = None
    hardened_nozzle: bool | None = None
    shop_url: str | None = Field(None, regex=URL_PATTERN)
    note: str | None = None

    class Config:
        anystr_strip_whitespace = True

    @validator(
        "brand",
        "material",
        "name",
        "full_weight_g",
        "status",
        "hardened_nozzle",
        pre=True,
    )
    def must_not_be_null(cls, value):
        if value is None:
            raise ValueError("This field cannot be empty")

        return value


@router.get("")
def get_filaments(
    status: FilamentStatus | None = None,
    material: str | None = None,
):
    return {
        "filaments": filament_service.get_filaments(status, material),
    }


@router.post("", status_code=201)
def add_filament(request_data: FilamentCreateRequest):
    return {
        "ids": filament_service.add_filament(request_data.dict()),
    }


@router.post("/scan")
def scan_barcode(request_data: BarcodeRequest):
    return filament_service.scan_barcode(request_data.barcode)


@router.post("/{filament_id}/arrived")
def mark_as_arrived(filament_id: int, request_data: BarcodeRequest):
    filament_service.mark_as_arrived(filament_id, request_data.barcode)

    return {"id": filament_id}


@router.post("/scan-tag")
def scan_tag(request_data: TagRequest):
    return filament_service.scan_tag(request_data.dict())


@router.post("/{filament_id}/tag")
def link_tag(filament_id: int, request_data: TagRequest):
    filament_service.link_tag(filament_id, request_data.dict())

    return {"id": filament_id}


@router.patch("/{filament_id}")
def update_filament(
    filament_id: int,
    request_data: FilamentUpdateRequest,
):
    filament_service.update_filament(
        filament_id,
        request_data.dict(exclude_unset=True),
    )

    return {"id": filament_id}


@router.delete("/{filament_id}")
def delete_filament(filament_id: int):
    filament_service.delete_filament(filament_id)

    return {"id": filament_id}
