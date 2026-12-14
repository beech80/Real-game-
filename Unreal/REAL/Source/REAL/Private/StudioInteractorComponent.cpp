#include "StudioInteractorComponent.h"

#include "EngineUtils.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "StudioInteractable.h"

void UStudioInteractorComponent::BeginPlay()
{
	Super::BeginPlay();
	APawn* Pawn = Cast<APawn>(GetOwner());
	APlayerController* PC = Pawn ? Cast<APlayerController>(Pawn->GetController()) : nullptr;
	if (!PC || !InteractAction) { return; }
	if (ULocalPlayer* LP = PC->GetLocalPlayer())
	{
		if (UEnhancedInputLocalPlayerSubsystem* Sub = LP->GetSubsystem<UEnhancedInputLocalPlayerSubsystem>())
		{
			if (MappingContext) { Sub->AddMappingContext(MappingContext, 10); }
		}
	}
	if (UEnhancedInputComponent* EIC = Cast<UEnhancedInputComponent>(PC->InputComponent))
	{
		EIC->BindAction(InteractAction, ETriggerEvent::Started, this, &UStudioInteractorComponent::TryInteract);
	}
}

AStudioInteractable* UStudioInteractorComponent::FindNearest(float& OutDistanceCm) const
{
	AStudioInteractable* Best = nullptr;
	OutDistanceCm = TNumericLimits<float>::Max();
	const FVector From = GetOwner()->GetActorLocation();
	for (TActorIterator<AStudioInteractable> It(GetWorld()); It; ++It)
	{
		const float D = FVector::Dist2D(From, It->GetActorLocation());
		if (D < OutDistanceCm && D <= SearchRadiusCm) { OutDistanceCm = D; Best = *It; }
	}
	return Best;
}

TArray<FName> UStudioInteractorComponent::TryInteract()
{
	float Distance = 0.0f;
	if (AStudioInteractable* Target = FindNearest(Distance))
	{
		return Target->Interact(Distance);
	}
	return {};
}
