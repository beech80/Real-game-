#include "StudioInteractable.h"

#include "Components/StaticMeshComponent.h"
#include "Kismet/GameplayStatics.h"
#include "REAL.h"

AStudioInteractable::AStudioInteractable()
{
	PrimaryActorTick.bCanEverTick = true;
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	SetRootComponent(Root);
	Base = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Base"));
	Base->SetupAttachment(Root);
	Hinge = CreateDefaultSubobject<USceneComponent>(TEXT("Hinge"));
	Hinge->SetupAttachment(Root);
	MovingPart = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("MovingPart"));
	MovingPart->SetupAttachment(Hinge);
}

void AStudioInteractable::BeginPlay()
{
	Super::BeginPlay();
	SM = FStudioInteractableSM();
	SM.Config = Config;
}

TArray<FName> AStudioInteractable::Interact(float DistanceCm)
{
	const TArray<FName> Events = SM.Interact(DistanceCm / 100.0f);  // data is in metres, Unreal in cm
	HandleEvents(Events);
	return Events;
}

void AStudioInteractable::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	HandleEvents(SM.Tick(DeltaSeconds));
	Hinge->SetRelativeRotation(FQuat(OpenAxis.GetSafeNormal(), FMath::DegreesToRadians(-SM.AngleDegrees())));
}

void AStudioInteractable::HandleEvents(const TArray<FName>& Events)
{
	for (const FName& E : Events)
	{
		USoundBase* Sound = nullptr;
		if (E == TEXT("open_started")) { Sound = OpenSound; }
		else if (E == TEXT("close_started")) { Sound = CloseSound ? CloseSound.Get() : OpenSound.Get(); }
		if (Sound)
		{
			UGameplayStatics::PlaySoundAtLocation(this, Sound, MovingPart->GetComponentLocation());
		}
		UE_LOG(LogREAL, Verbose, TEXT("%s: %s"), *InteractableId.ToString(), *E.ToString());
		OnEvent.Broadcast(E);
	}
}
