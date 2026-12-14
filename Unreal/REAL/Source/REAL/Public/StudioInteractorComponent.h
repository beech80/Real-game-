#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "StudioInteractorComponent.generated.h"

class UInputAction;
class UInputMappingContext;
class AStudioInteractable;

/** Add to the player pawn: binds IA_Interact (E / gamepad face-bottom) and interacts with the nearest interactable. */
UCLASS(ClassGroup = (Studio), meta = (BlueprintSpawnableComponent))
class REAL_API UStudioInteractorComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Studio") TObjectPtr<UInputAction> InteractAction;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Studio") TObjectPtr<UInputMappingContext> MappingContext;
	/** Search radius in cm; each interactable still applies its own range from data. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Studio") float SearchRadiusCm = 500.0f;

	UFUNCTION(BlueprintCallable, Category = "Studio") AStudioInteractable* FindNearest(float& OutDistanceCm) const;
	UFUNCTION(BlueprintCallable, Category = "Studio") TArray<FName> TryInteract();

protected:
	virtual void BeginPlay() override;
};
