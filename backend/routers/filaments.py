from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field, validator

from services import filament_service

FilamentStatus = Literal["maybe", "wanted", "ordered", "at_home", "empty"]

router = APIRouter(
    prefix="/api/filaments",
    tags=["Filaments"],
)


class FilamentCreateRequest(BaseModel):
    brand: str = Field(min_length=1)
    material: str = Field(min_length=1)
    name: str = Field(min_length=1)
    color_name: str | None = None
    color_hex: str | None = Field(None, regex="^#[0-9a-fA-F]{6}$")
    full_weight_g: int = Field(1000, gt=0)
    status: FilamentStatus = "wanted"
    remaining_g: int | None = Field(None, ge=0)
    location: str | None = None
    price: float | None = Field(None, ge=0)
    note: str | None = None

    class Config:
        anystr_strip_whitespace = True
class FilamentUpdateRequest(BaseModel):
    brand: str | None = Field(None, min_length=1)
    material: str | None = Field(None, min_length=1)
    name: str | None = Field(None, min_length=1)
    color_name: str | None = None
    color_hex: str | None = Field(None, regex="^#[0-9a-fA-F]{6}$")
    full_weight_g: int | None = Field(None, gt=0)
    status: FilamentStatus | None = None
    remaining_g: int | None = Field(None, ge=0)
    location: str | None = None
    price: float | None = Field(None, ge=0)
    note: str | None = None

    class Config:
        anystr_strip_whitespace = True

    @validator(
        "brand", "material", "name", "full_weight_g", "status", pre=True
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
        "id": filament_service.add_filament(request_data.dict()),
    }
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